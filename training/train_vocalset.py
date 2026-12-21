"""
Training Entrypoint for DAVA (baseline) & DAVA-Pro (Conformer-BiGRU upgrade) on VocalSet.

Hyperparameters follow Tables 5-6 of Chen et al. (2026):
  - Optimizer: AdamW (lr=1e-4, weight_decay=0.01)
  - Batch size: 32, Epochs: 80, Early stopping patience: 8
  - REAL GradNorm optimization step (enabled by default; disable via --no-gradnorm for ablation)
  - Focal Loss (gamma=2.0) / Class-Balanced Prototypical Focal Loss (DAVA-Pro)
  - Explicit supervision audit logging for pitch & aesthetic labels
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path
from typing import Dict

import pandas as pd
import torch
import torch.nn.functional as F
from sklearn.metrics import f1_score
from torch.utils.data import DataLoader
from tqdm import tqdm

from dataset import (
    SyntheticVocalSmokeDataset,
    TECHNIQUE_LABELS,
    VocalSetDataset,
    get_pitch_classes,
)
from dava_model import DAVAModel
from dava_pro_model import DAVAProModel
from losses import (
    AestheticOrdinalLoss,
    ClassBalancedPrototypicalFocalLoss,
    ConditionalDisentanglementLoss,
    FocalLoss,
    GradNormBalancer,
)


def build_model(
    model_name: str,
    pretrained: bool = False,
    pitch_mode: str = "vocalset9",
) -> torch.nn.Module:
    num_pitches = len(get_pitch_classes(pitch_mode))
    if model_name == "dava":
        return DAVAModel(
            num_techniques=len(TECHNIQUE_LABELS),
            num_pitches=num_pitches,
            pretrained_backbones=pretrained,
        )
    if model_name == "dava_pro":
        return DAVAProModel(
            num_techniques=len(TECHNIQUE_LABELS),
            num_pitches=num_pitches,
            pretrained_backbones=pretrained,
        )
    raise ValueError(f"Unknown model: {model_name}")


def measure_inference_latency_ms(
    model: torch.nn.Module, device: torch.device, include_cqt: bool, frames: int = 256, runs: int = 20
) -> float:
    model.eval()
    mfcc = torch.randn(1, 1, 39, frames, device=device)
    log_mel = torch.randn(1, 1, 80, frames, device=device)
    cqt = torch.randn(1, 1, 216, frames, device=device) if include_cqt else None

    with torch.no_grad():
        for _ in range(5):
            _ = model(mfcc, log_mel, cqt)
        if device.type == "cuda":
            torch.cuda.synchronize()
        start = time.perf_counter()
        for _ in range(runs):
            _ = model(mfcc, log_mel, cqt)
        if device.type == "cuda":
            torch.cuda.synchronize()
        elapsed_ms = ((time.perf_counter() - start) / runs) * 1000.0
    return round(elapsed_ms, 2)


def run_eval_epoch(
    model: torch.nn.Module,
    loader: DataLoader,
    device: torch.device,
    include_cqt: bool,
) -> Dict[str, float]:
    model.eval()
    y_true_t, y_pred_t = [], []
    pitch_correct_top1, pitch_correct_top3, pitch_total = 0, 0, 0

    with torch.no_grad():
        for batch in loader:
            mfcc = batch["mfcc"].to(device)
            log_mel = batch["log_mel"].to(device)
            cqt = batch["cqt"].to(device) if (include_cqt and "cqt" in batch) else None
            tech = batch["technique"].to(device)
            pitch = batch["pitch"].to(device)

            out = model(mfcc, log_mel, cqt)
            preds_t = out["technique_logits"].argmax(dim=-1)
            y_true_t.extend(tech.cpu().numpy().tolist())
            y_pred_t.extend(preds_t.cpu().numpy().tolist())

            valid_p = pitch != -100
            if valid_p.any():
                p_logits = out["pitch_logits"][valid_p]
                p_true = pitch[valid_p]
                pitch_correct_top1 += int((p_logits.argmax(dim=-1) == p_true).sum().item())
                top3 = p_logits.topk(k=min(3, p_logits.size(-1)), dim=-1).indices
                pitch_correct_top3 += int((top3 == p_true.unsqueeze(-1)).any(dim=-1).sum().item())
                pitch_total += int(p_true.numel())

    macro_f1 = f1_score(
        y_true_t, y_pred_t, labels=list(range(len(TECHNIQUE_LABELS))),
        average="macro", zero_division=0
    ) * 100.0
    pitch_top1 = (pitch_correct_top1 / max(1, pitch_total)) * 100.0 if pitch_total else 0.0
    pitch_top3 = (pitch_correct_top3 / max(1, pitch_total)) * 100.0 if pitch_total else 0.0
    return {
        "macro_f1": round(float(macro_f1), 2),
        "pitch_top1": round(float(pitch_top1), 2),
        "pitch_top3": round(float(pitch_top3), 2),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Train DAVA or DAVA-Pro on VocalSet.")
    parser.add_argument("--model", choices=["dava", "dava_pro"], default="dava")
    parser.add_argument("--pitch-mode", choices=["vocalset9", "full_chromatic"], default="vocalset9")
    parser.add_argument("--manifest", type=Path, default=Path("data/vocalset_manifest.csv"))
    parser.add_argument("--output-dir", type=Path, default=Path("checkpoints"))
    parser.add_argument("--epochs", type=int, default=80)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=1e-4)
    parser.add_argument("--gradnorm-lr", type=float, default=0.025)
    parser.add_argument("--no-gradnorm", action="store_true", help="Disable GradNorm for static weighting ablation.")
    parser.add_argument("--weight-decay", type=float, default=0.01)
    parser.add_argument("--patience", type=int, default=8)
    parser.add_argument("--num-workers", type=int, default=2)
    parser.add_argument("--pretrained", action="store_true")
    parser.add_argument("--synthetic-smoke-test", action="store_true")
    args = parser.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    include_cqt = args.model == "dava_pro"
    use_gradnorm = not args.no_gradnorm
    pitch_classes = get_pitch_classes(args.pitch_mode)
    print(
        f"Training {args.model.upper()} on {device} "
        f"(include_cqt={include_cqt}, pitch_mode={args.pitch_mode} [{len(pitch_classes)} classes], gradnorm={use_gradnorm})"
    )

    class_counts = None
    pitch_label_sources: Dict[str, int] = {}
    aesthetic_label_count = 0

    if args.synthetic_smoke_test:
        train_ds = SyntheticVocalSmokeDataset(num_samples=16, include_cqt=include_cqt, pitch_mode=args.pitch_mode)
        val_ds = SyntheticVocalSmokeDataset(num_samples=8, include_cqt=include_cqt, pitch_mode=args.pitch_mode)
        batch_size = min(args.batch_size, 8)
        pitch_label_sources = {"synthetic_smoke_test": 16}
        aesthetic_label_count = 16
    else:
        df = pd.read_csv(args.manifest)
        train_df = df[df["split"] == "train"].copy()
        val_df = df[df["split"] == "val"].copy()
        if train_df.empty or val_df.empty:
            raise ValueError(
                "Manifest must contain non-empty train and val splits. "
                "Check singer extraction and split assignment before training."
            )
        counts_series = train_df["technique_idx"].value_counts()
        class_counts = [int(counts_series.get(i, 1)) for i in range(len(TECHNIQUE_LABELS))]
        if "pitch_label_source" in train_df.columns:
            pitch_label_sources = {str(k): int(v) for k, v in train_df["pitch_label_source"].value_counts().to_dict().items()}
        aesthetic_label_count = int(train_df["aesthetic"].notna().sum()) if "aesthetic" in train_df.columns else 0

        print(f"Label audit (train split) -> pitch_label_source={pitch_label_sources}, aesthetic_labels={aesthetic_label_count}/{len(train_df)}")
        if pitch_label_sources.get("annotated", 0) == 0:
            print("WARNING: No annotated ground-truth pitch labels found in train split!")
        if aesthetic_label_count == 0:
            print("WARNING: No aesthetic ratings in train split — aesthetic head receives ZERO supervised signal.")

        train_ds = VocalSetDataset(train_df, include_cqt=include_cqt, augment=True)
        val_ds = VocalSetDataset(val_df, include_cqt=include_cqt, augment=False)
        batch_size = args.batch_size

    train_loader = DataLoader(
        train_ds, batch_size=batch_size, shuffle=True, num_workers=args.num_workers, pin_memory=(device.type == "cuda")
    )
    val_loader = DataLoader(
        val_ds, batch_size=batch_size, shuffle=False, num_workers=args.num_workers, pin_memory=(device.type == "cuda")
    )

    model = build_model(args.model, pretrained=args.pretrained, pitch_mode=args.pitch_mode).to(device)
    param_count = sum(p.numel() for p in model.parameters()) / 1e6
    print(f"Model parameters: {param_count:.2f}M")

    if args.model == "dava_pro":
        tech_criterion = ClassBalancedPrototypicalFocalLoss(
            num_classes=len(TECHNIQUE_LABELS), class_counts=class_counts, gamma=2.0
        ).to(device)
    else:
        tech_criterion = FocalLoss(gamma=2.0).to(device)

    pitch_criterion = FocalLoss(gamma=2.0, ignore_index=-100).to(device)
    aesthetic_criterion = AestheticOrdinalLoss(ordinal_weight=0.3).to(device)
    disentangle_criterion = ConditionalDisentanglementLoss(critic_weight=0.5).to(device)

    balancer = GradNormBalancer(["technique", "pitch", "aesthetic", "disentangle"]).to(device)
    model_optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=args.weight_decay)
    gradnorm_optimizer = torch.optim.Adam([balancer.weights], lr=args.gradnorm_lr) if use_gradnorm else None
    scheduler = torch.optim.lr_scheduler.StepLR(model_optimizer, step_size=15, gamma=0.1)
    scaler = torch.amp.GradScaler("cuda", enabled=(device.type == "cuda"))

    args.output_dir.mkdir(parents=True, exist_ok=True)
    best_f1 = -1.0
    no_improve = 0
    history = []
    ckpt_path = args.output_dir / f"{args.model}_best.pt"
    shared_params = model.shared_parameters()

    for epoch in range(1, args.epochs + 1):
        model.train()
        running_loss = 0.0

        pbar = tqdm(train_loader, desc=f"Epoch {epoch}/{args.epochs}", leave=False)
        for batch in pbar:
            mfcc = batch["mfcc"].to(device)
            log_mel = batch["log_mel"].to(device)
            cqt = batch["cqt"].to(device) if (include_cqt and "cqt" in batch) else None
            tech = batch["technique"].to(device)
            pitch = batch["pitch"].to(device)
            pitch_midi = batch["pitch_midi"].to(device)
            aesthetic = batch["aesthetic"].to(device)

            model_optimizer.zero_grad(set_to_none=True)
            if gradnorm_optimizer is not None:
                gradnorm_optimizer.zero_grad(set_to_none=True)

            # Run forward pass (AMP FP16 on CUDA for speed)
            with torch.amp.autocast("cuda", enabled=(device.type == "cuda")):
                out = model(mfcc, log_mel, cqt)

                if args.model == "dava_pro":
                    l_tech = tech_criterion(
                        out["technique_logits"],
                        tech,
                        embeddings=out.get("tech_embedding"),
                        prototypes=out.get("tech_prototypes"),
                    )
                else:
                    l_tech = tech_criterion(out["technique_logits"], tech)

                l_pitch = pitch_criterion(out["pitch_logits"], pitch)
                valid_midi = torch.isfinite(pitch_midi)
                if valid_midi.any():
                    l_pitch = l_pitch + 0.05 * F.smooth_l1_loss(out["pitch_reg"][valid_midi], pitch_midi[valid_midi])

                l_aes = aesthetic_criterion(out["aesthetic"], aesthetic)
                l_dis = disentangle_criterion(
                    out["z_timbre"],
                    out["z_pitch"],
                    out.get("timbre_from_pitch"),
                    out.get("pitch_from_timbre"),
                )

                loss_dict = {
                    "technique": l_tech,
                    "pitch": l_pitch,
                    "aesthetic": l_aes,
                    "disentangle": l_dis,
                }
                total_loss = balancer.weighted_loss(loss_dict)

            # Compute GradNorm gradient BEFORE backward (without modifying balancer.weights in-place yet)
            gn_grad = None
            if gradnorm_optimizer is not None:
                gn_loss = balancer.compute_gradnorm_loss(loss_dict, shared_params)
                if gn_loss.requires_grad:
                    gn_grad = torch.autograd.grad(
                        gn_loss, [balancer.weights], retain_graph=True, allow_unused=True
                    )[0]
                    if gn_grad is not None:
                        gn_grad = gn_grad.detach()

            scaler.scale(total_loss).backward()
            scaler.unscale_(model_optimizer)
            torch.nn.utils.clip_grad_norm_(model.parameters(), 2.0)
            scaler.step(model_optimizer)
            scaler.update()

            # Apply GradNorm task-weight update strictly AFTER model backward/step
            if gradnorm_optimizer is not None and gn_grad is not None:
                balancer.weights.grad = gn_grad
                gradnorm_optimizer.step()

            running_loss += float(total_loss.detach().item())
            pbar.set_postfix(loss=f"{total_loss.item():.3f}")

        scheduler.step()
        avg_loss = running_loss / max(1, len(train_loader))
        metrics = run_eval_epoch(model, val_loader, device, include_cqt)
        weights_snapshot = balancer.current_weights_dict()
        row = {"epoch": epoch, "train_loss": round(avg_loss, 4), "task_weights": weights_snapshot, **metrics}
        history.append(row)
        print(
            f"[Epoch {epoch:02d}] loss={avg_loss:.4f} | "
            f"val Macro-F1={metrics['macro_f1']:.2f}% | "
            f"Pitch Top-1={metrics['pitch_top1']:.2f}% | "
            f"Pitch Top-3={metrics['pitch_top3']:.2f}% | "
            f"weights={weights_snapshot}"
        )

        if metrics["macro_f1"] >= best_f1:
            best_f1 = metrics["macro_f1"]
            no_improve = 0
            torch.save(
                {
                    "model_name": args.model,
                    "pitch_mode": args.pitch_mode,
                    "gradnorm_enabled": use_gradnorm,
                    "pitch_label_sources": pitch_label_sources,
                    "has_aesthetic_labels": aesthetic_label_count > 0,
                    "state_dict": model.state_dict(),
                    "epoch": epoch,
                    "val_metrics": metrics,
                    "synthetic_smoke_test": args.synthetic_smoke_test,
                },
                ckpt_path,
            )
        else:
            no_improve += 1
            if no_improve >= args.patience:
                print(f"Early stopping triggered at epoch {epoch} (patience={args.patience}).")
                break

    latency_ms = measure_inference_latency_ms(
        model, device, include_cqt=include_cqt, frames=128 if args.synthetic_smoke_test else 256
    )
    meta = {
        "model": args.model,
        "pitch_mode": args.pitch_mode,
        "gradnorm_enabled": use_gradnorm,
        "pitch_label_sources": pitch_label_sources,
        "aesthetic_label_count": aesthetic_label_count,
        "params_millions": round(param_count, 2),
        "best_val_macro_f1": best_f1,
        "latency_ms_5s_estimate": latency_ms,
        "device": str(device),
        "synthetic_smoke_test": args.synthetic_smoke_test,
        "history": history,
    }
    meta_path = args.output_dir / f"{args.model}_history.json"
    meta_path.write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"Done. Saved checkpoint -> {ckpt_path} and training log -> {meta_path} (latency ~{latency_ms} ms)")


if __name__ == "__main__":
    main()
