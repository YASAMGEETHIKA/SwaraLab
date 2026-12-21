"""
Evaluation & Benchmark Exporter for DAVA & DAVA-Pro.

Reports real test-set metrics matching Chen et al. (2026) WITH honest label provenance:
  - Technique Macro-F1 & Per-class Precision / Recall / F1 (Fig. 14)
  - Pitch Top-1 & Top-3 Accuracy (explicitly flagged if pseudo-labeled or missing!)
  - Aesthetic R^2 & RMSE (explicitly marked 'untrained_no_labels' if no ratings exist!)
  - Normalized Confusion Matrices (Figs. 11-12)
  - Noise robustness at Clean, 20 dB, 10 dB, and 5 dB SNR (Table 13)
  - Inference latency (ms) & Real-Time Factor (RTF) for 5s clip (Table 11)
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Dict, List

import numpy as np
import pandas as pd
import torch
from sklearn.metrics import (
    classification_report,
    confusion_matrix,
    f1_score,
    r2_score,
    mean_squared_error,
)
from torch.utils.data import DataLoader

from dataset import (
    CLIP_SECONDS,
    TECHNIQUE_LABELS,
    VocalSetDataset,
    get_pitch_classes,
)
from train_vocalset import build_model, measure_inference_latency_ms


def evaluate_loader(
    model: torch.nn.Module,
    loader: DataLoader,
    device: torch.device,
    include_cqt: bool,
    num_pitches: int,
) -> Dict[str, object]:
    model.eval()
    yt_tech, yp_tech = [], []
    yt_pitch, yp_pitch_top1, pitch_top3_hits = [], [], 0
    yt_aes, yp_aes = [], []

    with torch.no_grad():
        for batch in loader:
            mfcc = batch["mfcc"].to(device)
            log_mel = batch["log_mel"].to(device)
            cqt = batch["cqt"].to(device) if (include_cqt and "cqt" in batch) else None
            out = model(mfcc, log_mel, cqt)

            yt_tech.extend(batch["technique"].numpy().tolist())
            yp_tech.extend(out["technique_logits"].argmax(dim=-1).cpu().numpy().tolist())

            p_true = batch["pitch"].to(device)
            valid_p = p_true != -100
            if valid_p.any():
                p_logits = out["pitch_logits"][valid_p]
                pt = p_true[valid_p]
                yt_pitch.extend(pt.cpu().numpy().tolist())
                yp_pitch_top1.extend(p_logits.argmax(dim=-1).cpu().numpy().tolist())
                top3 = p_logits.topk(k=min(3, p_logits.size(-1)), dim=-1).indices
                pitch_top3_hits += int((top3 == pt.unsqueeze(-1)).any(dim=-1).sum().item())

            a_true = batch["aesthetic"].numpy()
            a_pred = out["aesthetic"].cpu().numpy()
            valid_a = np.isfinite(a_true) & (a_true >= 0.0) & (a_true <= 1.0)
            if valid_a.any():
                yt_aes.extend(a_true[valid_a].tolist())
                yp_aes.extend(a_pred[valid_a].tolist())

    macro_f1 = round(float(f1_score(
        yt_tech, yp_tech, labels=list(range(len(TECHNIQUE_LABELS))),
        average="macro", zero_division=0
    ) * 100.0), 2)
    tech_cm = confusion_matrix(
        yt_tech, yp_tech, labels=list(range(len(TECHNIQUE_LABELS))), normalize="true"
    )
    per_class = classification_report(
        yt_tech,
        yp_tech,
        labels=list(range(len(TECHNIQUE_LABELS))),
        target_names=TECHNIQUE_LABELS,
        output_dict=True,
        zero_division=0,
    )

    pitch_top1 = round(float(np.mean(np.array(yt_pitch) == np.array(yp_pitch_top1)) * 100.0), 2) if yt_pitch else None
    pitch_top3 = round(float((pitch_top3_hits / max(1, len(yt_pitch))) * 100.0), 2) if yt_pitch else None
    pitch_cm = (
        confusion_matrix(
            yt_pitch, yp_pitch_top1, labels=list(range(num_pitches)), normalize="true"
        ).round(2).tolist()
        if yt_pitch and num_pitches <= 12
        else None
    )

    aes_r2 = round(float(r2_score(yt_aes, yp_aes)), 3) if len(yt_aes) >= 2 else None
    aes_rmse = round(float(mean_squared_error(yt_aes, yp_aes) ** 0.5), 4) if len(yt_aes) >= 2 else None

    return {
        "technique_macro_f1": macro_f1,
        "pitch_top1_acc": pitch_top1,
        "pitch_top3_acc": pitch_top3,
        "pitch_samples_evaluated": len(yt_pitch),
        "aesthetic_r2": aes_r2,
        "aesthetic_rmse": aes_rmse,
        "aesthetic_samples_evaluated": len(yt_aes),
        "technique_confusion_matrix": np.round(tech_cm, 2).tolist(),
        "pitch_confusion_matrix": pitch_cm,
        "per_class_report": per_class,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate trained DAVA / DAVA-Pro checkpoint.")
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--manifest", type=Path, default=Path("data/vocalset_manifest.csv"))
    parser.add_argument("--output-json", type=Path, default=Path("results/eval_summary.json"))
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--run-snr-sweep", action="store_true")
    args = parser.parse_args()

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    ckpt = torch.load(args.checkpoint, map_location=device)
    model_name = ckpt["model_name"]
    pitch_mode = ckpt.get("pitch_mode", "vocalset9")
    pitch_classes = get_pitch_classes(pitch_mode)
    include_cqt = model_name == "dava_pro"

    model = build_model(model_name, pitch_mode=pitch_mode).to(device)
    model.load_state_dict(ckpt["state_dict"])

    df = pd.read_csv(args.manifest)
    test_df = df[df["split"] == "test"].copy()
    if test_df.empty:
        raise ValueError("Manifest contains no rows with split=='test'.")

    # Provenance audit
    pitch_sources = (
        {str(k): int(v) for k, v in test_df["pitch_label_source"].value_counts().to_dict().items()}
        if "pitch_label_source" in test_df.columns
        else {"unknown": len(test_df)}
    )
    if pitch_sources.get("annotated", 0) > 0 and pitch_sources.get("pseudo_yin", 0) == 0:
        pitch_eval_mode = "ground_truth_annotated"
    elif pitch_sources.get("pseudo_yin", 0) > 0:
        pitch_eval_mode = "pseudo_yin_WARNING_not_ground_truth"
    else:
        pitch_eval_mode = "unsupervised_no_labels"

    has_aes_train = bool(ckpt.get("has_aesthetic_labels", False))
    aes_status = "supervised_evaluated" if has_aes_train else "untrained_no_labels"

    clean_loader = DataLoader(
        VocalSetDataset(test_df, include_cqt=include_cqt, augment=False),
        batch_size=args.batch_size,
        shuffle=False,
    )
    clean_metrics = evaluate_loader(model, clean_loader, device, include_cqt, len(pitch_classes))
    if not has_aes_train:
        clean_metrics["aesthetic_r2"] = None
        clean_metrics["aesthetic_rmse"] = None

    latency_ms = measure_inference_latency_ms(model, device, include_cqt=include_cqt, frames=256, runs=30)
    rtf = round((latency_ms / 1000.0) / CLIP_SECONDS, 5)

    snr_results: List[Dict[str, object]] = [{"condition": "Clean", "macro_f1": clean_metrics["technique_macro_f1"]}]
    if args.run_snr_sweep:
        for snr in [20, 10, 5]:
            noisy_loader = DataLoader(
                VocalSetDataset(test_df, include_cqt=include_cqt, augment=False, eval_snr_db=float(snr)),
                batch_size=args.batch_size,
                shuffle=False,
            )
            noisy_metrics = evaluate_loader(model, noisy_loader, device, include_cqt, len(pitch_classes))
            snr_results.append({"condition": f"{snr} dB SNR", "macro_f1": noisy_metrics["technique_macro_f1"]})

    summary = {
        "model": model_name,
        "pitch_mode": pitch_mode,
        "pitch_classes": len(pitch_classes),
        "pitch_eval_mode": pitch_eval_mode,
        "pitch_label_sources": pitch_sources,
        "aesthetic_status": aes_status,
        "gradnorm_enabled": bool(ckpt.get("gradnorm_enabled", False)),
        "checkpoint_epoch": ckpt.get("epoch"),
        "latency_ms_5s": latency_ms,
        "rtf_5s": rtf,
        "device": str(device),
        "test_clips": len(test_df),
        "clean_metrics": clean_metrics,
        "snr_robustness": snr_results,
    }
    args.output_json.parent.mkdir(parents=True, exist_ok=True)
    args.output_json.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"Saved evaluation results -> {args.output_json}")
    print(
        f"Macro-F1: {clean_metrics['technique_macro_f1']}% | "
        f"Pitch Top-3: {clean_metrics['pitch_top3_acc']}% ({pitch_eval_mode}) | "
        f"Aesthetic: {aes_status} | Latency (5s): {latency_ms} ms (RTF={rtf})"
    )


if __name__ == "__main__":
    main()
