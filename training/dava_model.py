"""
DAVA Baseline Architecture (Chen et al., 2026 — Table 4) with TRUE frame-level sequences.

Dual-branch multi-task network:
  - Timbre Encoder: ResNet18 retaining the temporal sequence (frequency-pooled -> (B, T', 512))
  - Pitch Encoder:  EfficientNet-B0 retaining the temporal sequence (frequency-pooled -> (B, T', 512))
  - Adversarial Disentanglement: Gradient Reversal + Conditional MLP discriminators
  - Shared Backbone: 4-layer Transformer Encoder (8 heads, FFN 2048, dropout 0.2) over REAL frames
  - Heads:
      * Technique (6 VocalSet classes)
      * Pitch (9 classes for Paper 16 protocol OR 49 chromatic C2-C6 classes + continuous MIDI regression)
      * Aesthetic (0-1 sigmoid, trained ONLY when human aesthetic labels exist)
"""

from __future__ import annotations

import math
from typing import Dict

import torch
import torch.nn as nn
import torch.nn.functional as F
import torchvision.models as tv_models


class GradReverseFn(torch.autograd.Function):
    @staticmethod
    def forward(ctx, x: torch.Tensor, lambd: float) -> torch.Tensor:
        ctx.lambd = lambd
        return x.view_as(x)

    @staticmethod
    def backward(ctx, grad_output: torch.Tensor):
        return -ctx.lambd * grad_output, None


def grad_reverse(x: torch.Tensor, lambd: float = 0.1) -> torch.Tensor:
    return GradReverseFn.apply(x, lambd)


class SinusoidalPositionalEncoding(nn.Module):
    """Eqs. (2)-(3) from Chen et al. (2026)."""

    def __init__(self, d_model: int, max_len: int = 512) -> None:
        super().__init__()
        pe = torch.zeros(max_len, d_model)
        position = torch.arange(0, max_len, dtype=torch.float).unsqueeze(1)
        div_term = torch.exp(
            torch.arange(0, d_model, 2).float() * (-math.log(10000.0) / d_model)
        )
        pe[:, 0::2] = torch.sin(position * div_term)
        pe[:, 1::2] = torch.cos(position * div_term)
        self.register_buffer("pe", pe.unsqueeze(0))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x: (B, T, D)
        seq_len = x.size(1)
        if seq_len > self.pe.size(1):
            raise ValueError(f"Sequence length {seq_len} exceeds positional encoding max_len={self.pe.size(1)}")
        return x + self.pe[:, :seq_len, :]


class ResNet18FrameEncoder(nn.Module):
    """
    ResNet18 adapted for 1-channel MFCC spectrograms that PRESERVES the temporal axis.
    Pools only over frequency (H) to output frame-level embeddings: (B, T', out_dim).
    """

    def __init__(self, out_dim: int = 512, pretrained: bool = False) -> None:
        super().__init__()
        weights = tv_models.ResNet18_Weights.DEFAULT if pretrained else None
        base = tv_models.resnet18(weights=weights)
        old_conv = base.conv1
        new_conv = nn.Conv2d(
            1,
            old_conv.out_channels,
            kernel_size=old_conv.kernel_size,
            stride=old_conv.stride,
            padding=old_conv.padding,
            bias=False,
        )
        if pretrained:
            with torch.no_grad():
                new_conv.weight.copy_(old_conv.weight.mean(dim=1, keepdim=True))
        base.conv1 = new_conv
        self.stem_and_layers = nn.Sequential(
            base.conv1,
            base.bn1,
            base.relu,
            base.maxpool,
            base.layer1,
            base.layer2,
            base.layer3,
            base.layer4,
        )
        self.proj = nn.Linear(512, out_dim)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x: (B, 1, F, T) -> feat: (B, 512, F', T')
        feat = self.stem_and_layers(x)
        seq = feat.mean(dim=2).transpose(1, 2)  # pool frequency only -> (B, T', 512)
        return self.proj(seq)


class EfficientNetB0FrameEncoder(nn.Module):
    """
    EfficientNet-B0 adapted for 1-channel Log-Mel spectrograms that PRESERVES the temporal axis.
    Outputs frame-level embeddings: (B, T', out_dim).
    """

    def __init__(self, out_dim: int = 512, pretrained: bool = False) -> None:
        super().__init__()
        weights = tv_models.EfficientNet_B0_Weights.DEFAULT if pretrained else None
        base = tv_models.efficientnet_b0(weights=weights)
        old_conv = base.features[0][0]
        new_conv = nn.Conv2d(
            1,
            old_conv.out_channels,
            kernel_size=old_conv.kernel_size,
            stride=old_conv.stride,
            padding=old_conv.padding,
            bias=False,
        )
        if pretrained:
            with torch.no_grad():
                new_conv.weight.copy_(old_conv.weight.mean(dim=1, keepdim=True))
        base.features[0][0] = new_conv
        self.features = base.features
        self.proj = nn.Linear(1280, out_dim)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x: (B, 1, F, T) -> feat: (B, 1280, F', T')
        feat = self.features(x)
        seq = feat.mean(dim=2).transpose(1, 2)  # pool frequency only -> (B, T', 1280)
        return self.proj(seq)


def align_sequence_lengths(seq_a: torch.Tensor, seq_b: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
    """Aligns two (B, T, D) frame sequences to the richer temporal length using linear interpolation."""
    ta, tb = seq_a.size(1), seq_b.size(1)
    if ta == tb:
        return seq_a, seq_b
    target_t = max(ta, tb)
    if ta != target_t:
        seq_a = F.interpolate(seq_a.transpose(1, 2), size=target_t, mode="linear", align_corners=False).transpose(1, 2)
    if tb != target_t:
        seq_b = F.interpolate(seq_b.transpose(1, 2), size=target_t, mode="linear", align_corners=False).transpose(1, 2)
    return seq_a, seq_b


class AdversarialDiscriminator(nn.Module):
    """2-layer MLP discriminator with Dropout(0.3) per Table 4."""

    def __init__(self, in_dim: int = 512, dropout: float = 0.3) -> None:
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(in_dim, 256),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(256, 1),
            nn.Sigmoid(),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x)


class DAVAModel(nn.Module):
    """Disentangled Adversarial Vocal Analyzer (DAVA) baseline model over REAL frame sequences."""

    def __init__(
        self,
        num_techniques: int = 6,
        num_pitches: int = 9,
        d_model: int = 512,
        nhead: int = 8,
        num_layers: int = 4,
        dim_feedforward: int = 2048,
        dropout: float = 0.2,
        pretrained_backbones: bool = False,
        grl_lambda: float = 0.1,
    ) -> None:
        super().__init__()
        self.grl_lambda = grl_lambda
        self.num_pitches = num_pitches

        # Dual-branch frame-level encoders (preserve time axis for vibrato/trill dynamics)
        self.timbre_encoder = ResNet18FrameEncoder(d_model, pretrained=pretrained_backbones)
        self.pitch_encoder = EfficientNetB0FrameEncoder(d_model, pretrained=pretrained_backbones)

        # Conditional adversarial disentanglement discriminators on utterance-pooled branch features
        self.timbre_disc = AdversarialDiscriminator(d_model, dropout=0.3)
        self.pitch_disc = AdversarialDiscriminator(d_model, dropout=0.3)

        # Frame-level feature fusion -> Transformer sequence encoder
        self.frame_fusion = nn.Sequential(
            nn.Linear(d_model * 2, d_model),
            nn.LayerNorm(d_model),
            nn.GELU(),
            nn.Dropout(dropout),
        )
        self.pos_enc = SinusoidalPositionalEncoding(d_model, max_len=256)

        encoder_layer = nn.TransformerEncoderLayer(
            d_model=d_model,
            nhead=nhead,
            dim_feedforward=dim_feedforward,
            dropout=dropout,
            activation="gelu",
            batch_first=True,
            norm_first=True,
        )
        self.transformer = nn.TransformerEncoder(encoder_layer, num_layers=num_layers)
        self.shared_norm = nn.LayerNorm(d_model)

        # Attention pooling over transformed frame sequence
        self.attn_pool = nn.Linear(d_model, 1)

        # Task-specific heads (Table 4)
        self.technique_head = nn.Sequential(
            nn.Linear(d_model, 256),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(256, num_techniques),
        )
        self.pitch_cls_head = nn.Sequential(
            nn.Linear(d_model, 256),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(256, num_pitches),
        )
        self.pitch_reg_head = nn.Sequential(
            nn.Linear(d_model, 256),
            nn.GELU(),
            nn.Linear(256, 1),
        )
        self.aesthetic_head = nn.Sequential(
            nn.Linear(d_model, 256),
            nn.GELU(),
            nn.Dropout(dropout),
            nn.Linear(256, 1),
            nn.Sigmoid(),
        )

    def shared_parameters(self):
        return list(self.frame_fusion.parameters()) + list(self.transformer.parameters())

    def forward(
        self,
        mfcc: torch.Tensor,
        log_mel: torch.Tensor,
        cqt: torch.Tensor | None = None,  # unused by baseline DAVA
    ) -> Dict[str, torch.Tensor]:
        """
        Args:
            mfcc:    (B, 1, 39, T)
            log_mel: (B, 1, 80, T)
        """
        seq_timbre = self.timbre_encoder(mfcc)    # (B, T1, 512)
        seq_pitch = self.pitch_encoder(log_mel)   # (B, T2, 512)

        seq_timbre, seq_pitch = align_sequence_lengths(seq_timbre, seq_pitch)

        z_timbre = seq_timbre.mean(dim=1)  # (B, 512)
        z_pitch = seq_pitch.mean(dim=1)    # (B, 512)

        timbre_from_pitch = self.timbre_disc(grad_reverse(z_pitch, self.grl_lambda))
        pitch_from_timbre = self.pitch_disc(grad_reverse(z_timbre, self.grl_lambda))

        # True frame-level temporal sequence enters Transformer attention
        frame_tokens = self.frame_fusion(torch.cat([seq_timbre, seq_pitch], dim=-1))
        frame_tokens = self.pos_enc(frame_tokens)
        h_seq = self.shared_norm(self.transformer(frame_tokens))

        attn_w = F.softmax(self.attn_pool(h_seq), dim=1)  # (B, T', 1)
        h = (h_seq * attn_w).sum(dim=1)                   # (B, 512)

        return {
            "technique_logits": self.technique_head(h),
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
