# DAVA & DAVA-Pro PyTorch Training Pipeline

This folder contains the **real PyTorch deep-learning implementation** for both:
1. **`dava_model.py`** — Baseline **DAVA** (*Chen et al., Egyptian Informatics Journal 34, 2026, 100997*, Table 4) upgraded to feed **true frame-level temporal sequences** `(B, T', 512)` from ResNet18 (MFCC 39ch) and EfficientNet-B0 (Log-Mel 80ch) into a 4-layer Transformer Encoder with attention pooling, adversarial disentanglement discriminators, and Technique / Pitch / Aesthetic heads.
2. **`dava_pro_model.py`** — **DAVA-Pro (Conformer-BiGRU Hybrid)**: adds a **Harmonic-CQT Tri-Branch Frame Encoder** (216 bins, 36/octave), portable **Conformer-BiGRU hybrid blocks** (Macaron FFN + Depthwise Conv + Bidirectional GRU gating — explicitly **BiGRU**, not CUDA Mamba-SSM kernels), **LoRA adapter hooks**, and a **Prototypical Cosine Technique Head** paired with **Class-Balanced Focal Loss**.

## Honest Status & Data Requirements

| Component | Status |
| :--- | :--- |
| Technique classification (6 classes) | Supervised directly from VocalSet folders/filenames |
| Pitch classification (`vocalset9` = C4–D5, `full_chromatic` = C2–C6) | Pass `--pitch-annotations-csv` for ground-truth supervision; `--auto-pitch` produces **YIN pseudo-labels** flagged as `pseudo_yin_WARNING_not_ground_truth` (never report pseudo-labels as ground-truth accuracy!) |
| Aesthetic scoring (0–1) | Pass `--aesthetic-annotations-csv` with human ratings; otherwise masked & reported as `untrained_no_labels` |
| GradNorm dynamic task weighting | Fully wired into `train_vocalset.py` with a dedicated optimizer step (disable via `--no-gradnorm` for ablation) |
| Temporal sequence modeling | Both models preserve real frame-level time axes `T'` before Transformer / Conformer-BiGRU |
| Sequence backbone in DAVA-Pro | Honestly named **Conformer-BiGRU Hybrid** (`nn.GRU`, portable across CPU/CUDA/MPS) |

---

## 1. Quick Smoke Test (No Dataset Required)

```bash
cd training
pip install -r requirements.txt
python train_vocalset.py --model dava_pro --synthetic-smoke-test --epochs 2
```

---

## 2. Full Training on Google Colab (Free T4 GPU)

1. Open [training/SwaraLab_DAVA_Colab.ipynb](SwaraLab_DAVA_Colab.ipynb) in Google Colab (**Runtime → Change runtime type → T4 GPU**).
2. Download and extract **VocalSet** from Zenodo (`https://zenodo.org/records/1193957`).
3. Build the singer-disjoint manifest. The default command deliberately does not create pseudo-pitch labels. Technique training can proceed; pitch training/evaluation requires independently annotated pitch labels. Add the optional CSV arguments only when you have verified annotations:
   ```bash
   python dataset.py \
     --vocalset-root /content/VocalSet/FULL \
     --output-csv data/vocalset_manifest.csv \
     --pitch-mode vocalset9
   ```
   Optional annotation arguments (only for real, independently verified labels):
   ```bash
   --pitch-annotations-csv /path/to/pitch_ground_truth.csv \
   --aesthetic-annotations-csv /path/to/aesthetic_ratings.csv
   ```
   *(To cover bass/male/Indian classical octaves from C2 to C6, use `--pitch-mode full_chromatic`.)*
4. Train **DAVA Baseline** and **DAVA-Pro (Conformer-BiGRU)** with real GradNorm & AMP FP16:
   ```bash
   python train_vocalset.py --model dava --pitch-mode vocalset9 --manifest data/vocalset_manifest.csv --epochs 25 --pretrained
   python train_vocalset.py --model dava_pro --pitch-mode vocalset9 --manifest data/vocalset_manifest.csv --epochs 25 --pretrained
   ```
5. Evaluate on the unseen test singers + SNR noise sweep (Clean, 20 dB, 10 dB, 5 dB SNR):
   ```bash
   python evaluate.py --checkpoint checkpoints/dava_best.pt --manifest data/vocalset_manifest.csv --output-json results/dava_eval.json --run-snr-sweep
   python evaluate.py --checkpoint checkpoints/dava_pro_best.pt --manifest data/vocalset_manifest.csv --output-json results/dava_pro_eval.json --run-snr-sweep
   ```
6. Import `results/*.json` into SwaraLab → **Benchmarks → 2 · Your Experimental Results → Import `eval_summary.json`**.

---

## 3. Optional FastAPI Model Server

```bash
export DAVA_CHECKPOINT=checkpoints/dava_pro_best.pt
uvicorn inference_api:app --host 0.0.0.0 --port 8000
```

Set `DAVA_INFERENCE_URL=https://<your-deployed-api>` in your SwaraLab server environment to enable `/api/dava-status` and `/api/dava-predict`.

## Important validation notes

- Feature sequences are now resampled across the **entire clip duration** to the fixed frame count; the tail of a recording is no longer discarded.
- Technique Macro-F1 explicitly includes all six technique labels, including classes absent from a particular split.
- Do not use `--auto-pitch` for ground-truth claims. It generates YIN pseudo-labels and the resulting pitch metrics are not comparable to independently annotated pitch accuracy.
- The API returns `aestheticScore: null` unless the checkpoint records human-rated aesthetic supervision.
- A successful synthetic smoke test verifies only that the training code runs; it is not a research result.
- Report model results only after a real training run and evaluation on held-out singers. Keep the paper's published metrics, your measured metrics, and proposed targets separate.
