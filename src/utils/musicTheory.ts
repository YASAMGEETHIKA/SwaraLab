import { RaagaDefinition, TechniqueScores, VocalTechnique } from '../types/vocal';

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const SWARA_LABELS = [
  'Sa',
  're',
  'Re',
  'ga',
  'Ga',
  'Ma',
  'Ma#',
  'Pa',
  'dha',
  'Dha',
  'ni',
  'Ni',
];

export const RAAGAS: RaagaDefinition[] = [
  {
    id: 'yaman',
    name: 'Raga Yaman',
    westernEquivalent: 'Lydian Mode',
    description: 'Serene evening raaga defined by Tivra Madhyam (Ma#) and glowing ascending phrases.',
    allowedSemitones: [0, 2, 4, 6, 7, 9, 11],
    vadi: 4, // Ga
    samvadi: 11, // Ni
    characteristicPhrase: 'Ni Re Ga · Ma# Dha Ni Sa\'',
  },
  {
    id: 'bhairav',
    name: 'Raga Bhairav',
    westernEquivalent: 'Double Harmonic Major',
    description: 'Meditative morning raaga featuring oscillating komal Re and komal Dha.',
    allowedSemitones: [0, 1, 4, 5, 7, 8, 11],
    vadi: 8, // dha
    samvadi: 1, // re
    characteristicPhrase: 'Ga Ma dha dha Pa · Ma Ga re Sa',
  },
  {
    id: 'bilawal',
    name: 'Raga Bilawal (Major)',
    westernEquivalent: 'Ionian / Major Scale',
    description: 'Bright, balanced scale ideal for VocalSet pitch, vibrato, and belt calibration.',
    allowedSemitones: [0, 2, 4, 5, 7, 9, 11],
    vadi: 9, // Dha
    samvadi: 4, // Ga
    characteristicPhrase: 'Sa Re Ga Ma · Pa Dha Ni Sa\'',
  },
  {
    id: 'bhimpalasi',
    name: 'Raga Bhimpalasi',
    westernEquivalent: 'Dorian Hexatonic/Heptatonic',
    description: 'Expressive afternoon raaga with tender komal Ga and komal Ni.',
    allowedSemitones: [0, 2, 3, 5, 7, 9, 10],
    vadi: 5, // Ma
    samvadi: 0, // Sa
    characteristicPhrase: 'ni Sa ga Ma · Pa ga Ma ga Re Sa',
  },
  {
    id: 'kafi',
    name: 'Raga Kafi',
    westernEquivalent: 'Dorian Mode',
    description: 'Folk-inflected raaga highlighting sweet komal Ga and komal Ni glides.',
    allowedSemitones: [0, 2, 3, 5, 7, 9, 10],
    vadi: 7, // Pa
    samvadi: 0, // Sa
    characteristicPhrase: 'Sa Re ga Ma Pa · Dha ni Dha Pa',
  },
  {
    id: 'asavari',
    name: 'Raga Asavari (Minor)',
    westernEquivalent: 'Natural Minor (Aeolian)',
    description: 'Deep, emotive minor scale using komal Ga, komal Dha, and komal Ni.',
    allowedSemitones: [0, 2, 3, 5, 7, 8, 10],
    vadi: 8, // dha
    samvadi: 3, // ga
    characteristicPhrase: 'Sa Re Ma Pa dha · ni dha Pa ga Re Sa',
  },
  {
    id: 'bhairavi',
    name: 'Raga Bhairavi',
    westernEquivalent: 'Phrygian Mode',
    description: 'Rich devotional scale using all four komal swaras: re, ga, dha, ni.',
    allowedSemitones: [0, 1, 3, 5, 7, 8, 10],
    vadi: 5, // Ma
    samvadi: 0, // Sa
    characteristicPhrase: 'Sa re ga Ma Pa · dha ni Sa\'',
  },
  {
    id: 'khamaj',
    name: 'Raga Khamaj',
    westernEquivalent: 'Mixolydian Mode',
    description: 'Bright romantic scale pairing shuddha Ga with expressive komal Ni in descent.',
    allowedSemitones: [0, 2, 4, 5, 7, 9, 10],
    vadi: 4, // Ga
    samvadi: 10, // ni
    characteristicPhrase: 'Ga Ma Pa Dha ni Dha Pa · Ma Ga Re Sa',
  },
  {
    id: 'bhupali',
    name: 'Raga Bhupali',
    westernEquivalent: 'Major Pentatonic',
    description: 'Open five-note scale omitting Ma and Ni for crisp, melodic phrasing.',
    allowedSemitones: [0, 2, 4, 7, 9],
    vadi: 4, // Ga
    samvadi: 9, // Dha
    characteristicPhrase: 'Sa Re Ga Pa Dha · Sa\' Dha Pa Ga Re Sa',
  },
  {
    id: 'malkauns',
    name: 'Raga Malkauns',
    westernEquivalent: 'Minor Pentatonic (no 5th)',
    description: 'Grave, hypnotic pentatonic raaga built on Sa, komal ga, Ma, komal dha, komal ni.',
    allowedSemitones: [0, 3, 5, 8, 10],
    vadi: 5, // Ma
    samvadi: 0, // Sa
    characteristicPhrase: 'Sa ga Ma dha ni · Sa\' ni dha Ma ga Sa',
  },
];

export function getRaagaById(id: string): RaagaDefinition {
  return RAAGAS.find((r) => r.id === id) ?? RAAGAS[0];
}

export function freqToMidi(freqHz: number): number {
  return 69 + 12 * Math.log2(freqHz / 440);
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteName(midi: number): string {
  const rounded = Math.round(midi);
  const noteIndex = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  return `${NOTE_NAMES[noteIndex]}${octave}`;
}

export function midiToSwara(midi: number, saMidi: number): string {
  const rounded = Math.round(midi);
  const semitone = (((rounded - saMidi) % 12) + 12) % 12;
  const octaveOffset = Math.floor((rounded - saMidi) / 12);
  const base = SWARA_LABELS[semitone];
  if (octaveOffset > 0) return `${base}'`;
  if (octaveOffset < 0) return `${base}.`;
  return base;
}

export function centsBetweenMidis(sungMidi: number, targetMidi: number): number {
  return (sungMidi - targetMidi) * 100;
}

/**
 * Checks whether a sung MIDI pitch lies within a raaga's allowed swaras
 * allowing a microtonal shruti tolerance (default ±38 cents).
 */
export function isPitchInRaaga(
  midi: number,
  saMidi: number,
  raaga: RaagaDefinition,
  toleranceCents = 38
): { inRaaga: boolean; nearestSemitone: number; deviationCents: number } {
  const rel = ((midi - saMidi) % 12 + 12) % 12;
  let minDiffSemitones = 12;
  let nearest = raaga.allowedSemitones[0];

  for (const allowed of raaga.allowedSemitones) {
    let diff = rel - allowed;
    if (diff > 6) diff -= 12;
    if (diff < -6) diff += 12;
    if (Math.abs(diff) < Math.abs(minDiffSemitones)) {
      minDiffSemitones = diff;
      nearest = allowed;
    }
  }

  const deviationCents = minDiffSemitones * 100;
  return {
    inRaaga: Math.abs(deviationCents) <= toleranceCents,
    nearestSemitone: nearest,
    deviationCents,
  };
}

/**
 * Computes RMS energy and zero-crossing rate (ZCR) of a PCM frame.
 */
export function computeTimeDomainFeatures(samples: Float32Array): {
  rms: number;
  zcr: number;
} {
  if (samples.length === 0) return { rms: 0, zcr: 0 };
  let sumSq = 0;
  let crossings = 0;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    sumSq += s * s;
    if (i > 0) {
      const prev = samples[i - 1];
      if ((s >= 0 && prev < 0) || (s < 0 && prev >= 0)) crossings++;
    }
  }
  return {
    rms: Math.sqrt(sumSq / samples.length),
    zcr: crossings / (samples.length - 1 || 1),
  };
}

// Reusable scratch buffers to avoid per-frame GC pauses during real-time 60fps pitch tracking
let yinDiffScratch = new Float32Array(0);
let yinCmndfScratch = new Float32Array(0);
let yinCenteredScratch = new Float32Array(0);

/**
 * YIN fundamental frequency (F0) estimator for real-time vocal pitch tracking.
 * Includes DC-offset removal, reusable scratch buffers, and octave-error rejection.
 * Returns frequency in Hz and confidence (0..1).
 */
export function estimatePitchYin(
  buffer: Float32Array,
  sampleRate: number,
  options: { minHz?: number; maxHz?: number; threshold?: number; rmsGate?: number } = {}
): { freqHz: number | null; confidence: number } {
  const minHz = options.minHz ?? 75;
  const maxHz = options.maxHz ?? 1050;
  const threshold = options.threshold ?? 0.14;
  const rmsGate = options.rmsGate ?? 0.012;

  if (buffer.length < 256) {
    return { freqHz: null, confidence: 0 };
  }

  // Remove DC offset so mic rumble/bias never skews the difference function
  let mean = 0;
  for (let i = 0; i < buffer.length; i++) mean += buffer[i];
  mean /= buffer.length;

  if (yinCenteredScratch.length < buffer.length) {
    yinCenteredScratch = new Float32Array(buffer.length);
  }
  const centered = yinCenteredScratch;
  let sumSq = 0;
  for (let i = 0; i < buffer.length; i++) {
    const v = buffer[i] - mean;
    centered[i] = v;
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / buffer.length);
  if (rms < rmsGate) {
    return { freqHz: null, confidence: 0 };
  }

  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  const maxLag = Math.min(Math.floor(buffer.length / 2), Math.floor(sampleRate / minHz));
  if (maxLag <= minLag) {
    return { freqHz: null, confidence: 0 };
  }

  const requiredLen = maxLag + 1;
  if (yinDiffScratch.length < requiredLen) {
    yinDiffScratch = new Float32Array(requiredLen);
    yinCmndfScratch = new Float32Array(requiredLen);
  }
  const diff = yinDiffScratch;
  const cmndf = yinCmndfScratch;
  cmndf[0] = 1;

  let runningSum = 0;
  const windowLen = Math.min(buffer.length - maxLag, 1024);

  for (let tau = 1; tau <= maxLag; tau++) {
    let sum = 0;
    for (let i = 0; i < windowLen; i++) {
      const d = centered[i] - centered[i + tau];
      sum += d * d;
    }
    diff[tau] = sum;
    runningSum += sum;
    cmndf[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  // Absolute threshold search (first local minimum below threshold avoids octave-down jumps)
  let tauEstimate = -1;
  for (let tau = minLag; tau <= maxLag; tau++) {
    if (cmndf[tau] < threshold) {
      while (tau + 1 <= maxLag && cmndf[tau + 1] < cmndf[tau]) {
        tau++;
      }
      tauEstimate = tau;
      break;
    }
  }

  // Fallback to global minimum if no lag crossed strict threshold (noisy recordings)
  if (tauEstimate === -1) {
    let bestTau = minLag;
    let bestVal = cmndf[minLag];
    for (let tau = minLag + 1; tau <= maxLag; tau++) {
      if (cmndf[tau] < bestVal) {
        bestVal = cmndf[tau];
        bestTau = tau;
      }
    }
    if (bestVal > 0.36) {
      return { freqHz: null, confidence: Math.max(0, 1 - bestVal) };
    }
    // Check half-lag (octave above) to prevent sub-harmonic octave drops in noisy audio
    const halfTau = Math.round(bestTau / 2);
    if (halfTau >= minLag && cmndf[halfTau] <= bestVal + 0.06) {
      tauEstimate = halfTau;
    } else {
      tauEstimate = bestTau;
    }
  }

  // Parabolic interpolation for sub-sample accuracy (critical for cents precision)
  let betterTau = tauEstimate;
  if (tauEstimate > minLag && tauEstimate < maxLag) {
    const s0 = cmndf[tauEstimate - 1];
    const s1 = cmndf[tauEstimate];
    const s2 = cmndf[tauEstimate + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-6) {
      const delta = (s2 - s0) / denom;
      if (Math.abs(delta) < 1) {
        betterTau = tauEstimate + delta;
      }
    }
  }

  const freqHz = sampleRate / betterTau;
  if (!Number.isFinite(freqHz) || freqHz < minHz || freqHz > maxHz) {
    return { freqHz: null, confidence: 0 };
  }

  const confidence = Math.max(0, Math.min(1, 1 - cmndf[tauEstimate]));
  return { freqHz, confidence };
}

/**
 * Classifies one of the 6 VocalSet singing techniques from real-time
 * pitch contour + timbre proxy features (disentangled timbre vs pitch view).
 */
export function classifyTechniqueFromFeatures(input: {
  recentMidis: number[]; // last ~0.4-0.6s of voiced MIDI values
  rms: number;
  zcr: number;
  spectralCentroidHz: number;
  currentHz: number | null;
  pitchConfidence?: number; // YIN periodicity (0..1) acts as an HNR proxy
}): { technique: VocalTechnique; probabilities: TechniqueScores } {
  const { recentMidis, rms, zcr, spectralCentroidHz, currentHz, pitchConfidence } = input;

  // Estimate pitch modulation range & reversals (vibrato/trill cue), filtering tiny single-frame jitter
  let pitchSpanCents = 0;
  let reversals = 0;
  if (recentMidis.length >= 4) {
    const mean = recentMidis.reduce((a, b) => a + b, 0) / recentMidis.length;
    const devs = recentMidis.map((m) => (m - mean) * 100);
    pitchSpanCents = Math.max(...devs) - Math.min(...devs);
    let prevSign = 0;
    for (let i = 1; i < devs.length; i++) {
      const d = devs[i] - devs[i - 1];
      if (Math.abs(d) > 8) {
        const sign = d > 0 ? 1 : -1;
        if (prevSign !== 0 && sign !== prevSign) reversals++;
        prevSign = sign;
      }
    }
  }

  const hnr = pitchConfidence ?? 0.85;
  const scores: TechniqueScores = {
    Straight: 0.25,
    Trill: 0.08,
    Vibrato: 0.14,
    Belt: 0.12,
    Breathy: 0.12,
    Fry: 0.06,
  };

  // Fry: low F0, gentle energy, and typically lower/irregular pulse periodicity
  if (currentHz !== null && currentHz < 138 && rms < 0.085) {
    scores.Fry += hnr < 0.85 ? 0.66 : 0.52;
  }

  // Breathy: turbulent airflow elevates ZCR and reduces harmonic confidence (HNR)
  if (zcr > 0.13 && rms < 0.13) {
    scores.Breathy += hnr < 0.8 ? 0.66 : 0.52;
  } else if ((zcr > 0.095 && spectralCentroidHz > 1800 && rms < 0.11) || (hnr < 0.68 && rms < 0.12 && zcr > 0.08)) {
    scores.Breathy += 0.42;
  }

  // Belt: high RMS, bright harmonic centroid, and strong periodic locking
  if (rms > 0.19 && spectralCentroidHz > 1300) {
    scores.Belt += hnr >= 0.72 ? 0.62 : 0.4;
  } else if (rms > 0.14 && spectralCentroidHz > 1100 && hnr >= 0.78) {
    scores.Belt += 0.34;
  }

  if (pitchSpanCents >= 145 && reversals >= 2) {
    scores.Trill += 0.62;
  } else if (pitchSpanCents >= 42 && pitchSpanCents < 145 && reversals >= 2) {
    scores.Vibrato += 0.58;
  } else if (pitchSpanCents < 38 && rms >= 0.06 && rms <= 0.185 && hnr >= 0.72) {
    scores.Straight += 0.45;
  }

  const total =
    scores.Straight +
    scores.Trill +
    scores.Vibrato +
    scores.Belt +
    scores.Breathy +
    scores.Fry;

  const probabilities: TechniqueScores = {
    Straight: Number((scores.Straight / total).toFixed(3)),
    Trill: Number((scores.Trill / total).toFixed(3)),
    Vibrato: Number((scores.Vibrato / total).toFixed(3)),
    Belt: Number((scores.Belt / total).toFixed(3)),
    Breathy: Number((scores.Breathy / total).toFixed(3)),
    Fry: Number((scores.Fry / total).toFixed(3)),
  };

  const entries = Object.entries(probabilities) as Array<[VocalTechnique, number]>;
  entries.sort((a, b) => b[1] - a[1]);

  return { technique: entries[0][0], probabilities };
}

export interface DetectedRaagaResult {
  raagaId: string;
  raagaName: string;
  saMidi: number; // tonic MIDI in C4–B4 (60..71)
  keyLabel: string;
  confidencePct: number; // 0..100
  pitchClassHistogram: number[]; // normalized 12 bins (C..B)
}

/**
 * Pure acoustic pitch-class matcher that identifies the most likely Raaga & Tonic (Sa)
 * from a collection of detected voiced MIDI notes (never defaults blindly to Bilawal).
 */
export function detectRaagaFromMidis(midis: number[]): DetectedRaagaResult {
  const hist = new Array<number>(12).fill(0);
  let validCount = 0;

  for (const m of midis) {
    if (!Number.isFinite(m) || m < 30 || m > 96) continue;
    const pc = ((Math.round(m) % 12) + 12) % 12;
    hist[pc] += 1;
    validCount += 1;
  }

  if (validCount === 0) {
    const fallback = getRaagaById('yaman');
    return {
      raagaId: fallback.id,
      raagaName: fallback.name,
      saMidi: 60,
      keyLabel: 'Sa = C4 · Auto-calibrate',
      confidencePct: 0,
      pitchClassHistogram: hist,
    };
  }

  const norm = hist.map((c) => c / validCount);
  let bestScore = -Infinity;
  let bestRaaga = RAAGAS[0];
  let bestTonicPc = 0;
  let bestInScaleRatio = 0;

  for (let tonic = 0; tonic < 12; tonic++) {
    for (const raaga of RAAGAS) {
      const allowedSet = new Set(raaga.allowedSemitones);
      let inScaleMass = 0;
      let outScaleMass = 0;

      for (let pc = 0; pc < 12; pc++) {
        const rel = ((pc - tonic) % 12 + 12) % 12;
        if (allowedSet.has(rel)) {
          inScaleMass += norm[pc];
        } else {
          outScaleMass += norm[pc];
        }
      }

      // Emphasize tonic Sa, fifth Pa (if allowed), vadi & samvadi presence
      const saBonus = norm[tonic] * 0.28;
      const vadiPc = (tonic + raaga.vadi) % 12;
      const samvadiPc = (tonic + raaga.samvadi) % 12;
      const vadiBonus = norm[vadiPc] * 0.1 + norm[samvadiPc] * 0.06;

      // Slight parsimony bonus for pentatonic scales ONLY when out-of-scale mass is genuinely tiny
      const sparsityBonus =
        raaga.allowedSemitones.length === 5 && outScaleMass < 0.06
          ? 0.06
          : raaga.allowedSemitones.length === 7
          ? 0.02
          : 0;

      // Distinguish identical pitch-class sets (Bhimpalasi vs Kafi) via dominant vadi note
      const score = inScaleMass - outScaleMass * 0.65 + saBonus + vadiBonus + sparsityBonus;

      if (score > bestScore) {
        bestScore = score;
        bestRaaga = raaga;
        bestTonicPc = tonic;
        bestInScaleRatio = inScaleMass;
      }
    }
  }

  const saMidi = 60 + bestTonicPc;
  const confidencePct = Math.round(Math.max(25, Math.min(99, bestInScaleRatio * 100)));

  return {
    raagaId: bestRaaga.id,
    raagaName: bestRaaga.name,
    saMidi,
    keyLabel: `Sa = ${NOTE_NAMES[bestTonicPc]}4 · ${bestRaaga.westernEquivalent}`,
    confidencePct,
    pitchClassHistogram: norm,
  };
}

/**
 * Pure tempo estimator from an RMS onset envelope sampled at frameRateHz.
 * Returns BPM clamped to 60..180.
 */
export function estimateBpmFromEnvelope(
  envelope: number[],
  frameRateHz: number
): number {
  if (envelope.length < 16 || frameRateHz <= 0) return 96;

  // Half-wave rectified first-order novelty function
  const novelty = new Array<number>(envelope.length).fill(0);
  for (let i = 1; i < envelope.length; i++) {
    const diff = envelope[i] - envelope[i - 1];
    novelty[i] = diff > 0 ? diff : 0;
  }

  const minLag = Math.max(1, Math.round((60 / 170) * frameRateHz));
  const maxLag = Math.min(novelty.length - 1, Math.round((60 / 62) * frameRateHz));

  let bestLag = Math.round((60 / 96) * frameRateHz);
  let bestCorr = -1;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    const len = novelty.length - lag;
    for (let i = 0; i < len; i++) {
      sum += novelty[i] * novelty[i + lag];
    }
    const corr = sum / Math.max(1, len);
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }

  const bpm = Math.round((60 * frameRateHz) / Math.max(1, bestLag));
  return Math.max(60, Math.min(180, bpm));
}
