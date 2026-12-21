"""
FastAPI Inference Server for trained DAVA / DAVA-Pro PyTorch models.

Exposes:
  GET  /health   -> model name, device, loaded checkpoint info
  POST /predict  -> accepts an audio file upload (WAV/MP3/M4A/OGG/WEBM) and returns:
                    - 6-class vocal technique probabilities & predicted class
                    - Top-3 pitch class predictions + continuous MIDI regression
                    - Aesthetic quality score (0-1)
                    - Real measured inference latency (ms)

Run locally or in Google Colab:
  export DAVA_CHECKPOINT=checkpoints/dava_pro_best.pt
  uvicorn inference_api:app --host 0.0.0.0 --port 8000
"""

from __future__ import annotations

import os
import tempfile
import time
from pathlib import Path

import librosa
import numpy as np
import torch
import torch.nn.functional as F
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from dataset import (
    CLIP_SECONDS,
    SAMPLE_RATE,
    TECHNIQUE_LABELS,
    extract_features,
    get_pitch_classes,
)
from train_vocalset import build_model

app = FastAPI(title="SwaraLab DAVA Inference API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

DEVICE = torch.device("cuda" if torch.cuda.is_available() else "cpu")
CHECKPOINT_PATH = Path(os.environ.get("DAVA_CHECKPOINT", "checkpoints/dava_pro_best.pt"))

_MODEL = None
_MODEL_NAME = None
_PITCH_MODE = "vocalset9"
_PITCH_CLASSES = get_pitch_classes("vocalset9")
_CHECKPOINT_EPOCH = None
_INCLUDE_CQT = True
_HAS_AESTHETIC_LABELS = False


def _load_model_if_available() -> None:
    global _MODEL, _MODEL_NAME, _PITCH_MODE, _PITCH_CLASSES, _CHECKPOINT_EPOCH, _INCLUDE_CQT, _HAS_AESTHETIC_LABELS
    if not CHECKPOINT_PATH.exists():
        _MODEL = None
        return
    ckpt = torch.load(CHECKPOINT_PATH, map_location=DEVICE)
    _MODEL_NAME = str(ckpt.get("model_name", "dava_pro"))
    _PITCH_MODE = str(ckpt.get("pitch_mode", "vocalset9"))
    _PITCH_CLASSES = get_pitch_classes(_PITCH_MODE)
    _CHECKPOINT_EPOCH = ckpt.get("epoch")
    _INCLUDE_CQT = _MODEL_NAME == "dava_pro"
    _HAS_AESTHETIC_LABELS = bool(ckpt.get("has_aesthetic_labels", False))
    model = build_model(_MODEL_NAME, pitch_mode=_PITCH_MODE).to(DEVICE)
    model.load_state_dict(ckpt["state_dict"])
    model.eval()
    _MODEL = model


_load_model_if_available()


@app.get("/health")
def health():
    return {
        "ok": True,
        "modelLoaded": _MODEL is not None,
        "modelName": _MODEL_NAME,
        "pitchMode": _PITCH_MODE,
        "checkpointEpoch": _CHECKPOINT_EPOCH,
        "checkpointPath": str(CHECKPOINT_PATH),
        "device": str(DEVICE),
        "aestheticHeadStatus": "trained_with_ratings" if _HAS_AESTHETIC_LABELS else "untrained_no_human_ratings",
    }


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    if _MODEL is None:
        raise HTTPException(
            status_code=503,
            detail=(
                f"No trained checkpoint found at {CHECKPOINT_PATH}. "
                "Train DAVA or DAVA-Pro on VocalSet first using train_vocalset.py."
            ),
        )

    raw_bytes = await file.read()
    if len(raw_bytes) < 64:
        raise HTTPException(status_code=400, detail="Empty or invalid audio upload.")
    if len(raw_bytes) > 15_000_000:
        raise HTTPException(status_code=413, detail="Audio file exceeds 15 MB limit.")

    suffix = Path(file.filename or "clip.wav").suffix or ".wav"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=True) as tmp:
        tmp.write(raw_bytes)
        tmp.flush()
        try:
            y, _ = librosa.load(tmp.name, sr=SAMPLE_RATE, mono=True, duration=CLIP_SECONDS)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Could not decode audio: {exc}") from exc

    target_len = int(SAMPLE_RATE * CLIP_SECONDS)
    if y.size < target_len:
        y = np.pad(y, (0, target_len - y.size))
    else:
        y = y[:target_len]

    feats = extract_features(y.astype(np.float32), sr=SAMPLE_RATE, include_cqt=_INCLUDE_CQT, target_frames=256)
    mfcc_t = torch.from_numpy(feats["mfcc"]).unsqueeze(0).unsqueeze(0).to(DEVICE)
    mel_t = torch.from_numpy(feats["log_mel"]).unsqueeze(0).unsqueeze(0).to(DEVICE)
    cqt_t = (
        torch.from_numpy(feats["cqt"]).unsqueeze(0).unsqueeze(0).to(DEVICE)
        if _INCLUDE_CQT and "cqt" in feats
        else None
    )

    with torch.no_grad():
        if DEVICE.type == "cuda":
            torch.cuda.synchronize()
        t0 = time.perf_counter()
        out = _MODEL(mfcc_t, mel_t, cqt_t)
        if DEVICE.type == "cuda":
            torch.cuda.synchronize()
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        tech_probs = F.softmax(out["technique_logits"][0], dim=-1).cpu().numpy()
        pitch_probs = F.softmax(out["pitch_logits"][0], dim=-1).cpu().numpy()
        pitch_reg = float(out["pitch_reg"][0].item())
        aesthetic = float(out["aesthetic"][0].item()) if _HAS_AESTHETIC_LABELS else None

    tech_idx = int(np.argmax(tech_probs))
    top3_indices = np.argsort(pitch_probs)[::-1][:3]

    return {
        "modelName": _MODEL_NAME,
        "device": str(DEVICE),
        "inferenceLatencyMs": latency_ms,
        "technique": {
            "predicted": TECHNIQUE_LABELS[tech_idx],
            "probabilities": {
                label: round(float(tech_probs[i]), 4)
                for i, label in enumerate(TECHNIQUE_LABELS)
            },
        },
        "pitch": {
            "top3": [
                {
                    "midi": _PITCH_CLASSES[int(i)],
                    "probability": round(float(pitch_probs[int(i)]), 4),
                }
                for i in top3_indices
            ],
            "predictedMidiRegression": round(pitch_reg, 2),
        },
        "aestheticScore": round(aesthetic, 4) if aesthetic is not None else None,
        "aestheticStatus": "trained_with_ratings" if _HAS_AESTHETIC_LABELS else "untrained_no_human_ratings",
    }
