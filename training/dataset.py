"""
VocalSet Dataset & Feature Extraction Pipeline for DAVA & DAVA-Pro.

Follows Chen et al. (2026) with honest label-provenance tracking:
  - Sample rate: 44,100 Hz
  - MFCC: 13 coeffs + delta + delta-delta = 39 channels
  - Log-Mel Spectrogram: 80 bins, n_fft=1024, hop_length=256
  - DAVA-Pro CQT: 6 octaves, 36 bins/octave = 216 bins
  - Singer-disjoint split (Table 2): 14 train / 3 val / 3 test singers
  - Pitch modes:
      * "vocalset9"      -> 9 classes (C4..D5, matching Paper 16 Figs. 11 & 13)
      * "full_chromatic" -> 49 classes (C2..C6, full vocal range + Indian classical octaves)
  - Supports external ground-truth annotation CSVs:
      * --pitch-annotations-csv     (columns: filename|path, pitch_midi|pitch_note)
      * --aesthetic-annotations-csv (columns: filename|path, aesthetic)
"""

from __future__ import annotations

import argparse
import re
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd
import torch
from torch.utils.data import Dataset

TECHNIQUE_LABELS = ["straight", "trill", "vibrato", "belt", "breathy", "fry"]
TECHNIQUE_TO_IDX = {name: i for i, name in enumerate(TECHNIQUE_LABELS)}

# 9 pitch classes aligned with Figs. 11 & 13 (C4=60 .. D5=74)
PITCH_MIDI_CLASSES = [60, 62, 64, 65, 67, 69, 71, 72, 74]

# Extended 49-semitone vocal range (C2=36 .. C6=84) covering bass/baritone/tenor/alto/soprano
PITCH_MIDI_FULL_CHROMATIC = list(range(36, 85))

NOTE_TO_SEMITONE = {
    "c": 0, "c#": 1, "db": 1, "d": 2, "d#": 3, "eb": 3, "e": 4, "f": 5,
    "f#": 6, "gb": 6, "g": 7, "g#": 8, "ab": 8, "a": 9, "a#": 10, "bb": 10, "b": 11,
}

SAMPLE_RATE = 44100
CLIP_SECONDS = 5.0
N_FFT = 1024
HOP_LENGTH = 256
N_MELS = 80
N_MFCC = 13
CQT_BINS = 216  # 6 octaves * 36 bins/octave
CQT_BINS_PER_OCTAVE = 36


def get_pitch_classes(pitch_mode: str = "vocalset9") -> List[int]:
    if pitch_mode == "full_chromatic":
        return PITCH_MIDI_FULL_CHROMATIC
    return PITCH_MIDI_CLASSES


def midi_to_chroma_idx(midi: float, tonic_midi: float = 60.0) -> int:
    """Maps any continuous MIDI pitch to 12-bin Swara/chroma class relative to Sa (tonic)."""
    return int(((round(midi - tonic_midi) % 12) + 12) % 12)


def parse_pitch_label(value: object) -> Optional[float]:
    """Parses numeric MIDI (e.g., 64, '64.0') or note name (e.g., 'C4', 'F#3', 'note_69')."""
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return None
    s = str(value).strip().lower()
    if not s:
        return None
    m_note_num = re.fullmatch(r"note_(\d{2})", s)
    if m_note_num:
        return float(m_note_num.group(1))
    m_num = re.fullmatch(r"-?\d+(\.\d+)?", s)
    if m_num:
        return float(s)
    m_name = re.fullmatch(r"([a-g][#b]?)([1-7])", s)
    if m_name:
        semitone = NOTE_TO_SEMITONE[m_name.group(1)]
        octave = int(m_name.group(2))
        return float((octave + 1) * 12 + semitone)
    return None


def midi_to_pitch_class_idx(midi: Optional[float], pitch_classes: List[int]) -> int:
    if midi is None or not np.isfinite(midi):
        return -1
    return int(np.argmin([abs(midi - p) for p in pitch_classes]))


def _extract_pitch_tag_from_filename(stem: str) -> Optional[float]:
    m = re.search(r"note_(\d{2})", stem.lower())
    if m:
        return float(m.group(1))
    return None


def _estimate_pitch_pseudo_yin(y: np.ndarray, sr: int) -> Optional[float]:
    """
    Pseudo-label fallback ONLY (NOT independent ground truth!).
    Always flagged as pitch_label_source='pseudo_yin' in the manifest.
    """
    import librosa

    f0 = librosa.yin(y, fmin=librosa.note_to_hz("C2"), fmax=librosa.note_to_hz("C6"), sr=sr)
    f0 = f0[np.isfinite(f0) & (f0 > 60)]
    if f0.size == 0:
        return None
    return float(np.median(librosa.hz_to_midi(f0)))


def _load_external_annotations(csv_path: Optional[Path], value_cols: List[str]) -> Dict[str, object]:
    if csv_path is None or not csv_path.exists():
        return {}
    ext = pd.read_csv(csv_path)
    key_col = "path" if "path" in ext.columns else "filename" if "filename" in ext.columns else ext.columns[0]
    val_col = next((c for c in value_cols if c in ext.columns), None)
    if val_col is None:
        raise ValueError(f"CSV {csv_path} must contain one of columns: {value_cols}")
    lookup: Dict[str, object] = {}
    for _, r in ext.iterrows():
        key = str(r[key_col]).strip()
        lookup[key] = r[val_col]
        lookup[Path(key).name.lower()] = r[val_col]
    return lookup


def build_vocalset_manifest(
    vocalset_root: Path,
    output_csv: Path,
    seed: int = 42,
    pitch_mode: str = "vocalset9",
    auto_pitch: bool = False,
    pitch_annotations_csv: Optional[Path] = None,
    aesthetic_annotations_csv: Optional[Path] = None,
) -> pd.DataFrame:
    """
    Scans a standard extracted VocalSet directory and builds a singer-disjoint CSV
    manifest (14 train / 3 val / 3 test singers) with explicit label provenance:
      - pitch_label_source: 'annotated' | 'pseudo_yin' | 'missing'
      - aesthetic_source:   'annotated' | 'missing'
    """
    wav_files = sorted(vocalset_root.rglob("*.wav"))
    if not wav_files:
        raise FileNotFoundError(f"No .wav files found under {vocalset_root}")

    pitch_classes = get_pitch_classes(pitch_mode)
    ext_pitch = _load_external_annotations(pitch_annotations_csv, ["pitch_midi", "pitch_note", "pitch"])
    ext_aes = _load_external_annotations(aesthetic_annotations_csv, ["aesthetic", "aesthetic_score", "score"])

    rows: List[Dict[str, object]] = []
    for wav in wav_files:
        parts = [p.lower() for p in wav.parts]
        singer = next((p for p in parts if p.startswith(("female", "male"))), wav.parent.parent.name.lower())
        name = wav.stem.lower()

        technique = None
        for t in TECHNIQUE_LABELS:
            if t in name or t in parts:
                technique = t
                break
        if technique is None:
            continue

        # 1. Pitch label provenance (strictly prefers ground-truth annotations over pseudo-labels)
        pitch_midi: Optional[float] = None
        pitch_source = "missing"
        ext_p = ext_pitch.get(str(wav.resolve()), ext_pitch.get(wav.name.lower()))
        if ext_p is not None:
            pitch_midi = parse_pitch_label(ext_p)
            if pitch_midi is not None:
                pitch_source = "annotated"

        if pitch_midi is None:
            tag_midi = _extract_pitch_tag_from_filename(wav.stem)
            if tag_midi is not None:
                pitch_midi = tag_midi
                pitch_source = "annotated"

        if pitch_midi is None and auto_pitch:
            import librosa

            y, sr = librosa.load(str(wav), sr=SAMPLE_RATE, mono=True, duration=CLIP_SECONDS)
            pitch_midi = _estimate_pitch_pseudo_yin(y, sr)
            if pitch_midi is not None:
                pitch_source = "pseudo_yin"

        pitch_idx = midi_to_pitch_class_idx(pitch_midi, pitch_classes)

        # 2. Aesthetic rating provenance (only marked 'annotated' when external ratings exist)
        aes_val = float("nan")
        aes_source = "missing"
        ext_a = ext_aes.get(str(wav.resolve()), ext_aes.get(wav.name.lower()))
        if ext_a is not None:
            try:
                parsed_a = float(ext_a)
                if np.isfinite(parsed_a) and 0.0 <= parsed_a <= 1.0:
                    aes_val = parsed_a
                    aes_source = "annotated"
            except (TypeError, ValueError):
                pass

        rows.append(
            {
                "path": str(wav.resolve()),
                "singer": singer,
                "technique": technique,
                "technique_idx": TECHNIQUE_TO_IDX[technique],
                "pitch_idx": pitch_idx,
                "pitch_midi": float(pitch_midi) if pitch_midi is not None else float("nan"),
                "pitch_label_source": pitch_source,
                "aesthetic": aes_val,
                "aesthetic_source": aes_source,
            }
        )

    df = pd.DataFrame(rows)
    if df.empty:
        raise ValueError("Could not match any VocalSet technique folders/filenames.")

    singers = sorted(df["singer"].unique().tolist())
    rng = np.random.default_rng(seed)
    rng.shuffle(singers)

    n = len(singers)
    n_test = max(1, min(3, round(n * 0.15)))
    n_val = max(1, min(3, round(n * 0.15)))
    test_singers = set(singers[:n_test])
    val_singers = set(singers[n_test : n_test + n_val])

    def _assign_split(s: str) -> str:
        if s in test_singers:
            return "test"
        if s in val_singers:
            return "val"
        return "train"

    df["split"] = df["singer"].map(_assign_split)
    output_csv.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(output_csv, index=False)

    p_counts = df["pitch_label_source"].value_counts().to_dict()
    a_count = int((df["aesthetic_source"] == "annotated").sum())
    print(
        f"Saved {len(df)} clips across {n} singers -> {output_csv} "
        f"(train={len(df[df.split=='train'])}, val={len(df[df.split=='val'])}, test={len(df[df.split=='test'])})"
    )
    print(f"Pitch mode: {pitch_mode} ({len(pitch_classes)} classes) | pitch_label_source={p_counts}")
    print(f"Annotated aesthetic labels: {a_count}/{len(df)}")
    if p_counts.get("pseudo_yin", 0) > 0:
        print("WARNING: Some pitch labels are YIN pseudo-labels — do NOT report them as ground-truth pitch accuracy.")
    if a_count == 0:
        print("NOTE: No aesthetic ratings provided — aesthetic head will remain masked/untrained.")
    return df


def add_noise_at_snr(wave: np.ndarray, snr_db: float, rng: np.random.Generator) -> np.ndarray:
    sig_power = float(np.mean(wave ** 2))
    if sig_power < 1e-10:
        return wave
    noise_power = sig_power / (10.0 ** (snr_db / 10.0))
    noise = rng.normal(0.0, np.sqrt(noise_power), size=wave.shape).astype(np.float32)
    return wave + noise


def spec_augment(spec: np.ndarray, rng: np.random.Generator, freq_masks: int = 2, time_masks: int = 2) -> np.ndarray:
    out = spec.copy()
    f, t = out.shape
    fill = float(out.mean())
    for _ in range(freq_masks):
        width = int(rng.integers(1, max(2, f // 8)))
        start = int(rng.integers(0, max(1, f - width)))
        out[start : start + width, :] = fill
    for _ in range(time_masks):
        width = int(rng.integers(1, max(2, t // 8)))
        start = int(rng.integers(0, max(1, t - width)))
        out[:, start : start + width] = fill
    return out


def _pad_or_trim_time(feat: np.ndarray, target_frames: int) -> np.ndarray:
    """Resample the complete time axis to a fixed length (never discard the tail).

    Feature extraction uses a fixed five-second waveform. Linear interpolation
    keeps the beginning, middle, and end represented when a model requires a
    fixed number of frames. Very short sequences are safely repeated/interpolated.
    """
    if feat.ndim != 2:
        raise ValueError(f"Expected a 2-D feature array [channels, time], got {feat.shape}")
    if target_frames <= 0:
        raise ValueError("target_frames must be positive")
    t = feat.shape[1]
    if t == target_frames:
        return feat.astype(np.float32, copy=False)
    if t == 0:
        return np.zeros((feat.shape[0], target_frames), dtype=np.float32)
    old_positions = np.linspace(0.0, 1.0, num=t, dtype=np.float64)
    new_positions = np.linspace(0.0, 1.0, num=target_frames, dtype=np.float64)
    resized = np.vstack([
        np.interp(new_positions, old_positions, channel)
        for channel in feat
    ])
    return resized.astype(np.float32, copy=False)


def _normalize_instance(feat: np.ndarray) -> np.ndarray:
    mean = float(feat.mean())
    std = float(feat.std())
    return (feat - mean) / max(std, 1e-5)


def extract_features(
    wave: np.ndarray,
    sr: int = SAMPLE_RATE,
    include_cqt: bool = True,
    target_frames: int = 256,
) -> Dict[str, np.ndarray]:
    import librosa

    mfcc_base = librosa.feature.mfcc(y=wave, sr=sr, n_mfcc=N_MFCC, n_fft=N_FFT, hop_length=HOP_LENGTH)
    delta1 = librosa.feature.delta(mfcc_base)
    delta2 = librosa.feature.delta(mfcc_base, order=2)
    mfcc_39 = np.concatenate([mfcc_base, delta1, delta2], axis=0).astype(np.float32)
    mfcc_39 = _normalize_instance(_pad_or_trim_time(mfcc_39, target_frames))

    mel = librosa.feature.melspectrogram(
        y=wave, sr=sr, n_fft=N_FFT, hop_length=HOP_LENGTH, n_mels=N_MELS
    )
    log_mel = librosa.power_to_db(mel, ref=np.max).astype(np.float32)
    log_mel = _normalize_instance(_pad_or_trim_time(log_mel, target_frames))

    result = {"mfcc": mfcc_39, "log_mel": log_mel}

    if include_cqt:
        cqt_mag = np.abs(
            librosa.cqt(
                y=wave,
                sr=sr,
                hop_length=HOP_LENGTH,
                fmin=librosa.note_to_hz("C2"),
                n_bins=CQT_BINS,
                bins_per_octave=CQT_BINS_PER_OCTAVE,
            )
        )
        cqt_db = librosa.amplitude_to_db(cqt_mag, ref=np.max).astype(np.float32)
        cqt_db = _normalize_instance(_pad_or_trim_time(cqt_db, target_frames))
        result["cqt"] = cqt_db

    return result


class VocalSetDataset(Dataset):
    """PyTorch Dataset returning (MFCC, Log-Mel, optional CQT) and multi-task labels."""

    def __init__(
        self,
        manifest_df: pd.DataFrame,
        include_cqt: bool = True,
        augment: bool = False,
        eval_snr_db: float | None = None,
        target_frames: int = 256,
        seed: int = 42,
    ) -> None:
        self.df = manifest_df.reset_index(drop=True)
        self.include_cqt = include_cqt
        self.augment = augment
        self.eval_snr_db = eval_snr_db
        self.target_frames = target_frames
        self.rng = np.random.default_rng(seed)

    def __len__(self) -> int:
        return len(self.df)

    def __getitem__(self, idx: int) -> Dict[str, torch.Tensor]:
        import librosa

        row = self.df.iloc[idx]
        target_len = int(SAMPLE_RATE * CLIP_SECONDS)
        y, _ = librosa.load(str(row["path"]), sr=SAMPLE_RATE, mono=True)
        if y.size >= target_len:
            if self.augment:
                start = int(self.rng.integers(0, max(1, y.size - target_len + 1)))
            else:
                start = (y.size - target_len) // 2
            y = y[start : start + target_len]
        else:
            y = np.pad(y, (0, target_len - y.size))
        y = y.astype(np.float32)

        if self.eval_snr_db is not None:
            y = add_noise_at_snr(y, self.eval_snr_db, self.rng)
        elif self.augment:
            y = y * float(self.rng.uniform(0.7, 1.25))
            if self.rng.random() < 0.45:
                snr = float(self.rng.choice([20.0, 15.0, 10.0, 5.0]))
                y = add_noise_at_snr(y, snr, self.rng)

        feats = extract_features(
            y, sr=SAMPLE_RATE, include_cqt=self.include_cqt, target_frames=self.target_frames
        )
        mfcc = feats["mfcc"]
        log_mel = feats["log_mel"]
        cqt = feats.get("cqt")

        if self.augment:
            if self.rng.random() < 0.5:
                log_mel = spec_augment(log_mel, self.rng)
            if cqt is not None and self.rng.random() < 0.5:
                cqt = spec_augment(cqt, self.rng)

        tech_idx = int(row["technique_idx"])
        pitch_idx = int(row["pitch_idx"]) if pd.notna(row.get("pitch_idx")) else -100
        if pitch_idx < 0:
            pitch_idx = -100
        pitch_midi = float(row["pitch_midi"]) if pd.notna(row.get("pitch_midi")) else float("nan")
        aesthetic = float(row["aesthetic"]) if pd.notna(row.get("aesthetic")) else float("nan")

        sample: Dict[str, torch.Tensor] = {
            "mfcc": torch.from_numpy(mfcc).unsqueeze(0),
            "log_mel": torch.from_numpy(log_mel).unsqueeze(0),
            "technique": torch.tensor(tech_idx, dtype=torch.long),
            "pitch": torch.tensor(pitch_idx, dtype=torch.long),
            "pitch_midi": torch.tensor(pitch_midi, dtype=torch.float32),
            "aesthetic": torch.tensor(aesthetic, dtype=torch.float32),
        }
        if cqt is not None:
            sample["cqt"] = torch.from_numpy(cqt).unsqueeze(0)
        return sample


class SyntheticVocalSmokeDataset(Dataset):
    """
    Lightweight synthetic tensor dataset strictly for pipeline verification
    (--synthetic-smoke-test). Do NOT use these metrics for research reporting.
    """

    def __init__(
        self,
        num_samples: int = 32,
        include_cqt: bool = True,
        target_frames: int = 128,
        pitch_mode: str = "vocalset9",
    ) -> None:
        self.num_samples = num_samples
        self.include_cqt = include_cqt
        self.target_frames = target_frames
        self.pitch_classes = get_pitch_classes(pitch_mode)

    def __len__(self) -> int:
        return self.num_samples

    def __getitem__(self, idx: int) -> Dict[str, torch.Tensor]:
        g = torch.Generator().manual_seed(idx + 17)
        tech = idx % len(TECHNIQUE_LABELS)
        pitch = idx % len(self.pitch_classes)
        sample: Dict[str, torch.Tensor] = {
            "mfcc": torch.randn(1, N_MFCC * 3, self.target_frames, generator=g),
            "log_mel": torch.randn(1, N_MELS, self.target_frames, generator=g),
            "technique": torch.tensor(tech, dtype=torch.long),
            "pitch": torch.tensor(pitch, dtype=torch.long),
            "pitch_midi": torch.tensor(float(self.pitch_classes[pitch]), dtype=torch.float32),
            "aesthetic": torch.tensor(float(0.3 + 0.08 * (idx % 9)), dtype=torch.float32),
        }
        if self.include_cqt:
            sample["cqt"] = torch.randn(1, CQT_BINS, self.target_frames, generator=g)
        return sample


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build singer-disjoint VocalSet manifest CSV.")
    parser.add_argument("--vocalset-root", type=Path, required=True)
    parser.add_argument("--output-csv", type=Path, default=Path("data/vocalset_manifest.csv"))
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--pitch-mode", choices=["vocalset9", "full_chromatic"], default="vocalset9")
    parser.add_argument("--pitch-annotations-csv", type=Path, default=None)
    parser.add_argument("--aesthetic-annotations-csv", type=Path, default=None)
    parser.add_argument(
        "--auto-pitch",
        action="store_true",
        help="Fallback YIN pseudo-labels when ground-truth annotations are absent (flagged as pseudo_yin!).",
    )
    args = parser.parse_args()
    build_vocalset_manifest(
        args.vocalset_root,
        args.output_csv,
        seed=args.seed,
        pitch_mode=args.pitch_mode,
        auto_pitch=args.auto_pitch,
        pitch_annotations_csv=args.pitch_annotations_csv,
        aesthetic_annotations_csv=args.aesthetic_annotations_csv,
    )
