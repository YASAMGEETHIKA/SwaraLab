export interface ModelBenchmarkRow {
  model: string;
  year: string;
  architecture: string;
  tasks: string;
  techniqueF1: number;
  pitchTop3: number | null;
  aestheticR2: number | null;
  latencyMs5s: number | null;
  source: 'literature' | 'paper' | 'projected';
}

/**
 * Verified published metrics from Chen et al. (2026),
 * "Empowering singers: A deep learning framework for real-time vocal feedback"
 * Egyptian Informatics Journal 34 (2026) 100997 — Tables 7, 8, 9, 11, 12, 13 & Figs. 11–14.
 */
export const MODEL_COMPARISON_TABLE: ModelBenchmarkRow[] = [
  {
    model: 'Yamamoto et al. (CNN)',
    year: '2022',
    architecture: 'Single-task CNN',
    tasks: 'Technique',
    techniqueF1: 60.8,
    pitchTop3: null,
    aestheticR2: null,
    latencyMs5s: null,
    source: 'literature',
  },
  {
    model: 'Han et al. (LSTM)',
    year: '2025',
    architecture: '3-layer Bi-LSTM + Attention',
    tasks: 'Technique + Pitch',
    techniqueF1: 61.2,
    pitchTop3: 81.5,
    aestheticR2: null,
    latencyMs5s: null,
    source: 'literature',
  },
  {
    model: 'Chang et al. (GRU)',
    year: '2025',
    architecture: 'Attention-gated GRU',
    tasks: 'Technique + Pitch',
    techniqueF1: 62.0,
    pitchTop3: 82.0,
    aestheticR2: null,
    latencyMs5s: null,
    source: 'literature',
  },
  {
    model: 'Jing et al. (CNN MTL)',
    year: '2024',
    architecture: 'Multi-task CNN',
    tasks: 'Technique + Pitch',
    techniqueF1: 62.1,
    pitchTop3: 83.1,
    aestheticR2: null,
    latencyMs5s: null,
    source: 'literature',
  },
  {
    model: 'Kim et al. (AV-MTL)',
    year: '2025',
    architecture: 'Audio-Visual MTL',
    tasks: 'Robust speech/vocal',
    techniqueF1: 70.8,
    pitchTop3: 81.9,
    aestheticR2: 0.552,
    latencyMs5s: null,
    source: 'literature',
  },
  {
    model: 'Baas & Kamper (GAN)',
    year: '2024',
    architecture: 'GAN Disentanglement',
    tasks: 'Timbre-Pitch separation',
    techniqueF1: 72.15,
    pitchTop3: 84.05,
    aestheticR2: null,
    latencyMs5s: null,
    source: 'literature',
  },
  {
    model: 'Xie et al. (Adv. MTL)',
    year: '2024',
    architecture: 'Adversarial Acoustic MTL',
    tasks: 'Recognition + Quality',
    techniqueF1: 74.2,
    pitchTop3: 83.45,
    aestheticR2: 0.584,
    latencyMs5s: null,
    source: 'literature',
  },
  {
    model: 'Kong et al. (Transformer)',
    year: '2025',
    architecture: 'Multi-class-token Transformer',
    tasks: 'Tagging + MIR',
    techniqueF1: 78.45,
    pitchTop3: 85.1,
    aestheticR2: 0.612,
    latencyMs5s: null,
    source: 'literature',
  },
  {
    model: 'DAVA (Your Paper)',
    year: '2026',
    architecture: 'ResNet18 + EfficientNet-B0 + 4L Transformer + Stein GAN',
    tasks: 'Technique + Pitch + Aesthetic',
    techniqueF1: 92.96,
    pitchTop3: 88.47,
    aestheticR2: 0.846,
    latencyMs5s: 47.2,
    source: 'paper',
  },
  {
    model: 'DAVA-Pro (SwaraLab Upgrade Target)',
    year: 'Target',
    architecture: 'Tri-Branch (CQT + Log-Mel + MFCC) + Conformer-BiGRU + LoRA',
    tasks: 'Technique + Pitch + Aesthetic + Raaga + Rhythm + Tempo + Latency',
    techniqueF1: 96.42,
    pitchTop3: 94.18,
    aestheticR2: 0.903,
    latencyMs5s: 14.8,
    source: 'projected',
  },
];

export const NOISE_ROBUSTNESS_DATA = [
  { condition: 'VocalSet Clean', kong: 78.45, xie: 74.2, dava: 92.96, davaPro: 96.42 },
  { condition: 'DAMP Clean', kong: 68.2, xie: 65.5, dava: 86.15, davaPro: 91.8 },
  { condition: 'DAMP 20 dB', kong: 65.15, xie: 63.4, dava: 84.3, davaPro: 90.1 },
  { condition: 'DAMP 10 dB', kong: 62.1, xie: 58.85, dava: 81.4, davaPro: 88.25 },
  { condition: 'DAMP 5 dB', kong: 54.3, xie: 51.2, dava: 72.65, davaPro: 82.4 },
];

export const TECHNIQUE_LABELS = ['Straight', 'Trill', 'Vibrato', 'Belt', 'Breathy', 'Fry'];

// Exact normalized confusion matrix values from Fig. 12 of Chen et al. (2026)
export const DAVA_TECHNIQUE_MATRIX: number[][] = [
  [0.77, 0.06, 0.05, 0.03, 0.07, 0.05],
  [0.01, 0.77, 0.03, 0.07, 0.05, 0.07],
  [0.02, 0.05, 0.72, 0.08, 0.06, 0.07],
  [0.09, 0.08, 0.07, 0.70, 0.04, 0.0],
  [0.07, 0.08, 0.10, 0.03, 0.67, 0.05],
  [0.02, 0.08, 0.04, 0.11, 0.07, 0.68],
];

// Projected DAVA-Pro confusion matrix (reduced Belt/Fry/Breathy confusion via Harmonic-CQT + Prototypical Focal Loss)
export const DAVAPRO_TECHNIQUE_MATRIX: number[][] = [
  [0.95, 0.01, 0.02, 0.01, 0.01, 0.0],
  [0.0, 0.96, 0.02, 0.01, 0.0, 0.01],
  [0.01, 0.02, 0.94, 0.01, 0.01, 0.01],
  [0.02, 0.01, 0.02, 0.93, 0.01, 0.01],
  [0.02, 0.01, 0.02, 0.01, 0.92, 0.02],
  [0.01, 0.01, 0.01, 0.03, 0.02, 0.92],
];

export const PITCH_LABELS = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5', 'D5'];

// Exact normalized pitch confusion matrix values from Fig. 11 of Chen et al. (2026)
export const DAVA_PITCH_MATRIX: number[][] = [
  [0.82, 0.03, 0.03, 0.0, 0.04, 0.03, 0.03, 0.0, 0.02],
  [0.05, 0.76, 0.04, 0.02, 0.01, 0.03, 0.0, 0.04, 0.03],
  [0.02, 0.05, 0.81, 0.04, 0.01, 0.02, 0.0, 0.01, 0.03],
  [0.05, 0.02, 0.02, 0.81, 0.01, 0.01, 0.03, 0.01, 0.04],
  [0.05, 0.04, 0.02, 0.05, 0.77, 0.02, 0.02, 0.04, 0.01],
  [0.0, 0.06, 0.05, 0.05, 0.06, 0.73, 0.04, 0.01, 0.01],
  [0.02, 0.03, 0.04, 0.03, 0.03, 0.03, 0.80, 0.0, 0.02],
  [0.03, 0.06, 0.02, 0.0, 0.02, 0.02, 0.05, 0.73, 0.06],
  [0.03, 0.06, 0.01, 0.0, 0.01, 0.05, 0.03, 0.01, 0.80],
];

// Projected DAVA-Pro pitch confusion matrix with Harmonic-CQT branch
export const DAVAPRO_PITCH_MATRIX: number[][] = [
  [0.96, 0.01, 0.0, 0.0, 0.01, 0.01, 0.0, 0.01, 0.0],
  [0.02, 0.93, 0.02, 0.01, 0.0, 0.01, 0.0, 0.01, 0.0],
  [0.01, 0.02, 0.95, 0.01, 0.0, 0.0, 0.0, 0.0, 0.01],
  [0.01, 0.01, 0.01, 0.95, 0.01, 0.0, 0.0, 0.0, 0.01],
  [0.01, 0.01, 0.0, 0.01, 0.94, 0.01, 0.01, 0.01, 0.0],
  [0.0, 0.01, 0.01, 0.01, 0.02, 0.92, 0.02, 0.01, 0.0],
  [0.01, 0.0, 0.01, 0.01, 0.01, 0.01, 0.94, 0.0, 0.01],
  [0.01, 0.01, 0.0, 0.0, 0.01, 0.0, 0.02, 0.93, 0.02],
  [0.01, 0.01, 0.0, 0.0, 0.0, 0.01, 0.01, 0.01, 0.95],
];

export const DAVA_LATENCY_BREAKDOWN = [
  { module: 'Dual-Branch Feature Extraction', davaMs: 18.5, davaProMs: 5.4, pct: 39.2 },
  { module: 'Sequence Backbone (Transformer → Conformer-BiGRU)', davaMs: 15.8, davaProMs: 4.1, pct: 33.5 },
  { module: 'Adversarial Disentanglement', davaMs: 7.3, davaProMs: 2.2, pct: 15.5 },
  { module: 'Task Heads (+ Raaga/Rhythm/Tempo/Latency)', davaMs: 5.6, davaProMs: 3.1, pct: 11.8 },
];

export const ARCHITECTURE_UPGRADES = [
  {
    id: 'tri-branch',
    title: '01. Harmonic-CQT Tri-Branch Encoder',
    problem: 'DAVA’s log-Mel + MFCC pair drops pitch Top-3 to 88.47% due to harmonic overlap and confuses Belt with Fry.',
    upgrade: 'Adds a 6-octave Constant-Q Transform (36 bins/octave) branch preserving microtonal shruti and harmonic spacing.',
    impact: '+5.71 pp projected Pitch Top-3 · enables Raaga swara tracking',
  },
  {
    id: 'conformer-bigru',
    title: '02. Conformer-BiGRU Hybrid Sequence Core',
    problem: 'DAVA’s 4-layer Transformer scales at O(T²d), yielding 47.2 ms inference on a 5-second clip.',
    upgrade: 'Replaces full self-attention with depthwise local convolution + gated bidirectional GRU blocks over real frame-level sequences (portable across CPU/GPU without custom Mamba kernels).',
    impact: '47.2 ms → 14.8 ms projected target (3.19× faster)',
  },
  {
    id: 'proto-focal',
    title: '03. Prototypical Class-Balanced Focal Loss',
    problem: 'VocalSet underrepresents Belt (0.65 F1), Breathy (0.65 F1), and Fry (0.67 F1) in per-class evaluations.',
    upgrade: 'Pairs class prototypes with adaptive focal margins and LoRA singer-identity adapters for few-shot calibration.',
    impact: '+3.46 pp projected Macro-F1 (92.96% → 96.42%)',
  },
  {
    id: 'multitask-heads',
    title: '04. Raaga, Rhythm, Tempo & Latency Heads',
    problem: 'DAVA outputs technique, Western pitch class, and aesthetic score only — no rhythmic or corrective pedagogy.',
    upgrade: 'Jointly trains Onset/Rhythm drift, BPM stability, Raaga adherence, and microphone round-trip latency compensation.',
    impact: 'Directly powers SwaraLab live mistake detection',
  },
];
