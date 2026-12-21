"""
Multi-task losses and GradNorm dynamic task balancing for DAVA & DAVA-Pro.

Grounded in Chen et al. (2026), Egyptian Informatics Journal 34, 100997:
- Eq. (7): Focal Loss for class-imbalanced technique & pitch classification
- Eq. (8): Dynamic multi-task weighted total loss with GradNorm
- Eqs. (18)-(20): Adversarial / Stein-score timbre-pitch disentanglement proxy
- Aesthetic scoring: Masked MSE + ordinal pairwise ranking loss
- NT-Xent contrastive loss for representation invariance under augmentation
"""

from __future__ import annotations

from typing import Dict, List, Optional

import torch
import torch.nn as nn
import torch.nn.functional as F


class FocalLoss(nn.Module):
    """Standard multi-class Focal Loss (Eq. 7 of Chen et al., 2026)."""

    def __init__(
        self,
        gamma: float = 2.0,
        alpha: Optional[torch.Tensor] = None,
        label_smoothing: float = 0.0,
        ignore_index: int = -100,
    ) -> None:
        super().__init__()
        self.gamma = gamma
        self.label_smoothing = label_smoothing
        self.ignore_index = ignore_index
        if alpha is not None:
            self.register_buffer("alpha", alpha.float())
        else:
            self.alpha = None

    def forward(self, logits: torch.Tensor, targets: torch.Tensor) -> torch.Tensor:
        valid = targets != self.ignore_index
        if not valid.any():
            return logits.new_tensor(0.0)

        logits = logits[valid]
        targets = targets[valid]

        ce = F.cross_entropy(
            logits,
            targets,
            reduction="none",
            label_smoothing=self.label_smoothing,
        )
        log_pt = -F.cross_entropy(logits, targets, reduction="none")
        pt = torch.exp(log_pt).clamp(min=1e-6, max=1.0)
        focal_weight = (1.0 - pt) ** self.gamma

        if self.alpha is not None:
            at = self.alpha.to(logits.device).gather(0, targets)
            focal_weight = focal_weight * at

        return (focal_weight * ce).mean()


class ClassBalancedPrototypicalFocalLoss(nn.Module):
    """
    DAVA-Pro loss targeting minority/subtle VocalSet techniques (Belt, Breathy, Fry).
    Combines class-balanced Focal Loss with a prototype margin pull term in embedding space.
    """

    def __init__(
        self,
        num_classes: int,
        class_counts: Optional[List[int]] = None,
        beta: float = 0.99,
        gamma: float = 2.0,
        proto_weight: float = 0.15,
        label_smoothing: float = 0.05,
    ) -> None:
        super().__init__()
        if class_counts is not None and len(class_counts) == num_classes:
            effective_num = [1.0 - (beta ** max(1, c)) for c in class_counts]
            weights = [(1.0 - beta) / max(1e-6, e) for e in effective_num]
            mean_w = sum(weights) / len(weights)
            alpha = torch.tensor([w / mean_w for w in weights], dtype=torch.float32)
        else:
            alpha = None

        self.focal = FocalLoss(
            gamma=gamma, alpha=alpha, label_smoothing=label_smoothing
        )
        self.proto_weight = proto_weight

    def forward(
        self,
        logits: torch.Tensor,
        targets: torch.Tensor,
        embeddings: Optional[torch.Tensor] = None,
        prototypes: Optional[torch.Tensor] = None,
    ) -> torch.Tensor:
        loss = self.focal(logits, targets)
        if (
            self.proto_weight > 0
            and embeddings is not None
            and prototypes is not None
        ):
            z = F.normalize(embeddings, dim=-1)
            p = F.normalize(prototypes, dim=-1)
            target_proto = p.index_select(0, targets)
            cos_dist = 1.0 - (z * target_proto).sum(dim=-1)
            loss = loss + self.proto_weight * cos_dist.mean()
        return loss


class AestheticOrdinalLoss(nn.Module):
    """Combines MSE and pairwise ordinal ranking loss on normalized [0, 1] scores."""

    def __init__(self, ordinal_weight: float = 0.3) -> None:
        super().__init__()
        self.ordinal_weight = ordinal_weight

    def forward(
        self,
        preds: torch.Tensor,
        targets: torch.Tensor,
        mask: Optional[torch.Tensor] = None,
    ) -> torch.Tensor:
        preds = preds.view(-1)
        targets = targets.view(-1)
        if mask is not None:
            valid = mask.bool().view(-1)
        else:
            valid = torch.isfinite(targets) & (targets >= 0.0) & (targets <= 1.0)

        if not valid.any():
            return preds.new_tensor(0.0)

        p = preds[valid]
        t = targets[valid]
        mse = F.mse_loss(p, t)

        if p.numel() < 2 or self.ordinal_weight <= 0.0:
            return mse

        # Pairwise ordinal consistency loss: sign(p_i - p_j) should match sign(t_i - t_j)
        diff_t = t.unsqueeze(1) - t.unsqueeze(0)
        diff_p = p.unsqueeze(1) - p.unsqueeze(0)
        pair_mask = diff_t.abs() > 0.02
        if not pair_mask.any():
            return mse

        ordinal_target = torch.sign(diff_t[pair_mask])
        ordinal_loss = F.softplus(-ordinal_target * diff_p[pair_mask] * 5.0).mean()
        return mse + self.ordinal_weight * ordinal_loss


class ConditionalDisentanglementLoss(nn.Module):
    """
    Practical differentiable proxy for conditional Stein-score disentanglement
    (Eqs. 18-20): minimizes cross-covariance (HSIC/Frobenius correlation) between
    timbre embedding z_t and pitch embedding z_p plus adversarial score-critic loss.
    """

    def __init__(self, critic_weight: float = 0.5) -> None:
        super().__init__()
        self.critic_weight = critic_weight

    def forward(
        self,
        z_timbre: torch.Tensor,
        z_pitch: torch.Tensor,
        timbre_from_pitch_logits: Optional[torch.Tensor] = None,
        pitch_from_timbre_logits: Optional[torch.Tensor] = None,
    ) -> torch.Tensor:
        zt = F.normalize(z_timbre - z_timbre.mean(dim=0, keepdim=True), dim=-1)
        zp = F.normalize(z_pitch - z_pitch.mean(dim=0, keepdim=True), dim=-1)
        n = max(1, zt.shape[0])
        cross_cov = (zt.T @ zp) / n
        ortho_loss = (cross_cov ** 2).sum() / cross_cov.numel()

        adv_loss = z_timbre.new_tensor(0.0)
        if timbre_from_pitch_logits is not None:
            # Least-squares adversarial independence push toward uniform 0.5 probability
            adv_loss = adv_loss + ((timbre_from_pitch_logits - 0.5) ** 2).mean()
        if pitch_from_timbre_logits is not None:
            adv_loss = adv_loss + ((pitch_from_timbre_logits - 0.5) ** 2).mean()

        return ortho_loss + self.critic_weight * adv_loss


def nt_xent_loss(
    z1: torch.Tensor, z2: torch.Tensor, temperature: float = 0.2
) -> torch.Tensor:
    """Normalized Temperature-scaled Cross Entropy (SimCLR / NT-Xent) loss."""
    b = z1.shape[0]
    if b < 2:
        return z1.new_tensor(0.0)
    z1 = F.normalize(z1, dim=-1)
    z2 = F.normalize(z2, dim=-1)
    reps = torch.cat([z1, z2], dim=0)  # (2B, D)
    sim = (reps @ reps.T) / temperature
    mask = torch.eye(2 * b, device=sim.device, dtype=torch.bool)
    sim = sim.masked_fill(mask, -1e9)
    labels = torch.cat(
        [
            torch.arange(b, 2 * b, device=sim.device),
            torch.arange(0, b, device=sim.device),
        ]
    )
    return F.cross_entropy(sim, labels)


class GradNormBalancer(nn.Module):
    """
    GradNorm dynamic multi-task loss weighting (Chen et al., 2018 / DAVA Eq. 8).
    """

    def __init__(self, task_names: List[str], alpha: float = 1.5) -> None:
        super().__init__()
        self.task_names = list(task_names)
        self.alpha = alpha
        self.weights = nn.Parameter(torch.ones(len(task_names), dtype=torch.float32))
        self.register_buffer(
            "initial_losses", torch.zeros(len(task_names), dtype=torch.float32)
        )
        self.initialized = False

    def weighted_loss(
        self, losses: Dict[str, torch.Tensor]
    ) -> torch.Tensor:
        w = F.softplus(self.weights)
        w = w * (len(self.task_names) / w.sum().clamp(min=1e-6))
        total = None
        for idx, name in enumerate(self.task_names):
            if name not in losses:
                continue
            term = w[idx] * losses[name]
            total = term if total is None else total + term
        if total is None:
            return self.weights.new_tensor(0.0)
        return total

    def compute_gradnorm_loss(
        self,
        losses: Dict[str, torch.Tensor],
        shared_params: List[torch.nn.Parameter],
    ) -> torch.Tensor:
        active_indices = [
            i
            for i, name in enumerate(self.task_names)
            if name in losses and losses[name].requires_grad and float(losses[name].detach().item()) > 0.0
        ]
        if not active_indices or not shared_params:
            return self.weights.new_tensor(0.0)

        loss_vec = torch.stack([losses[self.task_names[i]] for i in active_indices])
        if not self.initialized:
            with torch.no_grad():
                for idx, val in zip(active_indices, loss_vec.detach()):
                    self.initial_losses[idx] = val.clamp(min=1e-6)
                self.initialized = True
        else:
            with torch.no_grad():
                for idx, val in zip(active_indices, loss_vec.detach()):
                    if self.initial_losses[idx] <= 0.0:
                        self.initial_losses[idx] = val.clamp(min=1e-6)

        w = F.softplus(self.weights)
        w = w * (len(self.task_names) / w.sum().clamp(min=1e-6))

        norms = []
        for idx, loss_val in zip(active_indices, loss_vec):
            grads = torch.autograd.grad(
                w[idx] * loss_val,
                shared_params,
                retain_graph=True,
                create_graph=True,
                allow_unused=True,
            )
            flat_sq = sum(g.norm(2) ** 2 for g in grads if g is not None)
            norms.append(torch.sqrt(flat_sq + 1e-12))

        norms_t = torch.stack(norms)
        mean_norm = norms_t.mean().detach()

        with torch.no_grad():
            init_slice = self.initial_losses[active_indices].clamp(min=1e-6)
            ratios = loss_vec.detach() / init_slice
            inv_rates = ratios / ratios.mean().clamp(min=1e-6)
            targets = (mean_norm * (inv_rates ** self.alpha)).detach()

        return F.l1_loss(norms_t, targets)

    def current_weights_dict(self) -> Dict[str, float]:
        with torch.no_grad():
            w = F.softplus(self.weights)
            w = w * (len(self.task_names) / w.sum().clamp(min=1e-6))
            return {name: round(float(w[i].item()), 3) for i, name in enumerate(self.task_names)}
