"""
DAVA-Pro Architecture (SwaraLab Proposed Upgrade — Conformer-BiGRU Hybrid).

Honest architectural specification:
  1. Harmonic-CQT Tri-Branch Frame Encoder: Adds a 6-octave CQT (36 bins/octave) CNN + SE
     branch preserving harmonic overtones and microtonal shruti spacing along the time axis.
  2. Conformer-BiGRU Hybrid Backbone: Macaron FFN + Depthwise Separable Conv + Bidirectional
     GRU gated recurrence operating over REAL frame-level temporal sequences.
     (NOTE: This explicitly uses a Bidirectional GRU, NOT a CUDA Mamba-SSM kernel, so it runs
     portably on any CPU/CUDA/MPS device without custom kernel compilation.)
  3. LoRA-style low-rank adapter for few-shot singer/domain calibration.
  4. Prototypical Cosine Technique Head paired with Class-Balanced Focal Loss.
  5. Configurable pitch classes: 9 classes (Paper 16 C4-D5) OR 49 chromatic classes (C2-C6).
"""

from __future__ import annotations

from typing import Dict

import torch
import torch.nn as nn
import torch.nn.functional as F

from dava_model import (
    AdversarialDiscriminator,
    EfficientNetB0FrameEncoder,
    ResNet18FrameEncoder,
    align_sequence_lengths,
    grad_reverse,
)


class SqueezeExcite2d(nn.Module):
    def __init__(self, channels: int, reduction: int = 8) -> None:
        super().__init__()
        mid = max(8, channels // reduction)
        self.fc = nn.Sequential(
            nn.AdaptiveAvgPool2d(1),
            nn.Flatten(),
            nn.Linear(channels, mid),
            nn.SiLU(),
            nn.Linear(mid, channels),
            nn.Sigmoid(),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        w = self.fc(x).unsqueeze(-1).unsqueeze(-1)
        return x * w


class HarmonicCQTFrameEncoder(nn.Module):
    """
    Lightweight harmonic-preserving encoder for 2D Constant-Q Transform inputs.
    Pools only across frequency bins so frame-level temporal resolution is preserved.
    """

    def __init__(self, out_dim: int = 512) -> None:
        super().__init__()
        self.conv = nn.Sequential(
            nn.Conv2d(1, 32, kernel_size=3, stride=(2, 2), padding=1, bias=False),
            nn.BatchNorm2d(32),
            nn.SiLU(),
            SqueezeExcite2d(32),
            nn.Conv2d(32, 64, kernel_size=3, stride=(2, 2), padding=1, bias=False),
            nn.BatchNorm2d(64),
            nn.SiLU(),
            SqueezeExcite2d(64),
            nn.Conv2d(64, 128, kernel_size=3, stride=(2, 2), padding=1, bias=False),
            nn.BatchNorm2d(128),
            nn.SiLU(),
            SqueezeExcite2d(128),
            nn.Conv2d(128, 256, kernel_size=3, stride=(2, 2), padding=1, bias=False),
            nn.BatchNorm2d(256),
            nn.SiLU(),
        )
        self.proj = nn.Linear(256, out_dim)

    def forward(self, cqt: torch.Tensor) -> torch.Tensor:
        # cqt: (B, 1, 216, T) -> (B, 256, F', T') -> pool F' -> (B, T', out_dim)
        feat = self.conv(cqt)
        seq = feat.mean(dim=2).transpose(1, 2)
        return self.proj(seq)


class LoRAAdapter(nn.Module):
    """Optional low-rank adapter for few-shot singer/domain calibration."""

    def __init__(self, dim: int, rank: int = 8, alpha: float = 16.0) -> None:
        super().__init__()
        self.scale = alpha / rank
        self.down = nn.Linear(dim, rank, bias=False)
        self.up = nn.Linear(rank, dim, bias=False)
        nn.init.kaiming_uniform_(self.down.weight, a=5 ** 0.5)
        nn.init.zeros_(self.up.weight)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return x + self.scale * self.up(self.down(x))


class ConformerBiGRUBlock(nn.Module):
    """
    Portable Conformer + Gated Bidirectional GRU hybrid block over frame-level sequences.
    Combines Macaron FFN, depthwise local convolution, and BiGRU temporal recurrence.
    """

    def __init__(
        self, d_model: int = 512, conv_kernel: int = 5, dropout: float = 0.2
    ) -> None:
        super().__init__()
        self.ffn1 = nn.Sequential(
            nn.LayerNorm(d_model),
            nn.Linear(d_model, d_model * 2),
            nn.SiLU(),
            nn.Dropout(dropout),
            nn.Linear(d_model * 2, d_model),
            nn.Dropout(dropout),
        )

        self.seq_norm = nn.LayerNorm(d_model)
        self.in_proj = nn.Linear(d_model, d_model * 2)
        self.dw_conv = nn.Conv1d(
            d_model,
            d_model,
            kernel_size=conv_kernel,
            padding=conv_kernel // 2,
            groups=d_model,
        )
        self.bi_gru_gate = nn.GRU(
            input_size=d_model,
            hidden_size=d_model // 2,
            num_layers=1,
            batch_first=True,
            bidirectional=True,
        )
        self.out_proj = nn.Sequential(
            nn.Linear(d_model, d_model),
            nn.Dropout(dropout),
        )

        self.ffn2 = nn.Sequential(
            nn.LayerNorm(d_model),
            nn.Linear(d_model, d_model * 2),
            nn.SiLU(),
            nn.Dropout(dropout),
            nn.Linear(d_model * 2, d_model),
            nn.Dropout(dropout),
        )
        self.final_norm = nn.LayerNorm(d_model)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x = x + 0.5 * self.ffn1(x)

        h = self.seq_norm(x)
        val, gate = self.in_proj(h).chunk(2, dim=-1)
        val_c = self.dw_conv(val.transpose(1, 2)).transpose(1, 2)
        val_c = F.silu(val_c)
        gru_out, _ = self.bi_gru_gate(val_c)
        mixed = gru_out * torch.sigmoid(gate)
        x = x + self.out_proj(mixed)

        x = x + 0.5 * self.ffn2(x)
        return self.final_norm(x)


class PrototypicalCosineHead(nn.Module):
    """Cosine similarity head with learnable class prototypes & scale."""

    def __init__(self, in_dim: int, num_classes: int, init_scale: float = 12.0) -> None:
        super().__init__()
        self.prototypes = nn.Parameter(torch.randn(num_classes, in_dim) * 0.02)
        self.scale = nn.Parameter(torch.tensor(init_scale))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        z = F.normalize(x, dim=-1)
        p = F.normalize(self.prototypes, dim=-1)
        return self.scale.clamp(min=1.0, max=32.0) * (z @ p.T)


class DAVAProModel(nn.Module):
    """Tri-Branch (MFCC + Log-Mel + Harmonic-CQT) Conformer-BiGRU Hybrid over REAL frames."""

    def __init__(
        self,
        num_techniques: int = 6,
        num_pitches: int = 9,
        d_model: int = 512,
        num_blocks: int = 4,
        dropout: float = 0.2,
        pretrained_backbones: bool = False,
        grl_lambda: float = 0.1,
        lora_rank: int = 8,
    ) -> None:
        super().__init__()
        self.grl_lambda = grl_lambda
        self.num_pitches = num_pitches

        # Tri-branch frame-level encoders
        self.timbre_encoder = ResNet18FrameEncoder(d_model, pretrained=pretrained_backbones)
        self.mel_encoder = EfficientNetB0FrameEncoder(d_model, pretrained=pretrained_backbones)
        self.cqt_encoder = HarmonicCQTFrameEncoder(d_model)

        # Frame-level harmonic pitch fusion over Mel & CQT
        self.pitch_fusion = nn.Sequential(
            nn.Linear(d_model * 2, d_model),
            nn.SiLU(),
            nn.LayerNorm(d_model),
        )

        # Adversarial disentanglement critics
        self.timbre_disc = AdversarialDiscriminator(d_model, dropout=0.3)
        self.pitch_disc = AdversarialDiscriminator(d_model, dropout=0.3)

        # Tri-branch per-frame fusion + LoRA adapter -> Conformer-BiGRU hybrid sequence stack
        self.frame_fusion = nn.Sequential(
            nn.Linear(d_model * 3, d_model),
            nn.LayerNorm(d_model),
            nn.SiLU(),
            nn.Dropout(dropout),
        )
        self.lora = LoRAAdapter(d_model, rank=lora_rank)

        self.blocks = nn.ModuleList(
            [ConformerBiGRUBlock(d_model=d_model, dropout=dropout) for _ in range(num_blocks)]
        )
        self.shared_norm = nn.LayerNorm(d_model)
        self.attn_pool = nn.Linear(d_model, 1)

        # Technique head: prototypical cosine classifier for imbalanced VocalSet styles
        self.tech_proj = nn.Sequential(
            nn.Linear(d_model, 256),
            nn.SiLU(),
            nn.Dropout(dropout),
        )
        self.technique_head = PrototypicalCosineHead(256, num_techniques)

        # Pitch classification + continuous MIDI regression
        self.pitch_cls_head = nn.Sequential(
            nn.Linear(d_model, 256),
            nn.SiLU(),
            nn.Dropout(dropout),
            nn.Linear(256, num_pitches),
        )
        self.pitch_reg_head = nn.Sequential(
            nn.Linear(d_model, 256),
            nn.SiLU(),
            nn.Linear(256, 1),
        )

        # Aesthetic scoring (0-1 sigmoid; requires external human ratings for supervision)
        self.aesthetic_head = nn.Sequential(
            nn.Linear(d_model, 256),
            nn.SiLU(),
            nn.Dropout(dropout),
            nn.Linear(256, 1),
            nn.Sigmoid(),
        )

    def shared_parameters(self):
        return list(self.frame_fusion.parameters()) + list(self.blocks.parameters())

    def forward(
        self,
        mfcc: torch.Tensor,
        log_mel: torch.Tensor,
        cqt: torch.Tensor | None = None,
    ) -> Dict[str, torch.Tensor]:
        seq_timbre = self.timbre_encoder(mfcc)
        seq_mel = self.mel_encoder(log_mel)
        if cqt is not None:
            seq_cqt = self.cqt_encoder(cqt)
        else:
            seq_cqt = torch.zeros_like(seq_mel)

        seq_timbre, seq_mel = align_sequence_lengths(seq_timbre, seq_mel)
        seq_mel, seq_cqt = align_sequence_lengths(seq_mel, seq_cqt)
        seq_timbre, seq_cqt = align_sequence_lengths(seq_timbre, seq_cqt)

        seq_pitch = self.pitch_fusion(torch.cat([seq_mel, seq_cqt], dim=-1))

        z_timbre = seq_timbre.mean(dim=1)
        z_pitch = seq_pitch.mean(dim=1)

        timbre_from_pitch = self.timbre_disc(grad_reverse(z_pitch, self.grl_lambda))
        pitch_from_timbre = self.pitch_disc(grad_reverse(z_timbre, self.grl_lambda))

        # True frame-level sequence into Conformer-BiGRU hybrid blocks
        frame_tokens = self.frame_fusion(torch.cat([seq_timbre, seq_mel, seq_cqt], dim=-1))
        frame_tokens = self.lora(frame_tokens)
        for blk in self.blocks:
            frame_tokens = blk(frame_tokens)
        h_seq = self.shared_norm(frame_tokens)

        attn_w = F.softmax(self.attn_pool(h_seq), dim=1)
        h = (h_seq * attn_w).sum(dim=1)

        tech_emb = self.tech_proj(h)
        tech_logits = self.technique_head(tech_emb)

        return {
            "technique_logits": tech_logits,
            "tech_embedding": tech_emb,
            "tech_prototypes": self.technique_head.prototypes,
            "pitch_logits": self.pitch_cls_head(h),
            "pitch_reg": self.pitch_reg_head(h).squeeze(-1),
            "aesthetic": self.aesthetic_head(h).squeeze(-1),
            "embedding": h,
            "sequence_embedding": h_seq,
            "z_timbre": z_timbre,
            "z_pitch": z_pitch,
            "timbre_from_pitch": timbre_from_pitch,
            "pitch_from_timbre": pitch_from_timbre,
        }
