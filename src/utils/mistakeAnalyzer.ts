import {
  MelodyNote,
  MistakeSeverity,
  PitchFrame,
  SongTrack,
  TechniqueScores,
  VocalMistake,
  VocalReport,
  VocalTechnique,
} from '../types/vocal';
import {
  getRaagaById,
  isPitchInRaaga,
  midiToNoteName,
  midiToSwara,
} from './musicTheory';

export function getActiveTargetNote(
  notes: MelodyNote[],
  timeSec: number
): MelodyNote | null {
  for (const n of notes) {
    if (timeSec >= n.startTime && timeSec <= n.startTime + n.duration) {
      return n;
    }
  }
  return null;
}

function severityFromCents(absCents: number): MistakeSeverity {
  if (absCents >= 95) return 'major';
  if (absCents >= 55) return 'moderate';
  return 'minor';
}

function severityFromMs(absMs: number): MistakeSeverity {
  if (absMs >= 260) return 'major';
  if (absMs >= 150) return 'moderate';
  return 'minor';
}

export interface ClassMetrics {
  precision: number;
  recall: number;
  f1: number;
  support: number;
}

/**
 * True unweighted Macro-F1 (matches sklearn.metrics.f1_score(..., average='macro'))
 * computed from class-wise Precision and Recall across all classes present in yTrue/yPred.
 * Distinct from simple frame-level match percentage (correct / total).
 */
export function computeMacroF1(
  yTrue: VocalTechnique[],
  yPred: VocalTechnique[]
): { macroF1Pct: number; perClass: Record<VocalTechnique, ClassMetrics> } {
  const classes: VocalTechnique[] = ['Straight', 'Trill', 'Vibrato', 'Belt', 'Breathy', 'Fry'];
  const perClass = {} as Record<VocalTechnique, ClassMetrics>;
  const n = Math.min(yTrue.length, yPred.length);
  const f1Values: number[] = [];

  for (const cls of classes) {
    let tp = 0;
    let fp = 0;
    let fn = 0;
    let support = 0;
    for (let i = 0; i < n; i++) {
      if (yTrue[i] === cls) support++;
      if (yTrue[i] === cls && yPred[i] === cls) tp++;
      else if (yTrue[i] !== cls && yPred[i] === cls) fp++;
      else if (yTrue[i] === cls && yPred[i] !== cls) fn++;
    }
    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
    perClass[cls] = {
      precision: Number((precision * 100).toFixed(1)),
      recall: Number((recall * 100).toFixed(1)),
      f1: Number((f1 * 100).toFixed(1)),
      support,
    };
    if (support > 0 || tp + fp > 0) {
      f1Values.push(f1);
    }
  }

  const macroF1Pct =
    f1Values.length > 0
      ? Number(((f1Values.reduce((a, b) => a + b, 0) / f1Values.length) * 100).toFixed(1))
      : 0;

  return { macroF1Pct, perClass };
}

/**
 * Generates a realistic simulated singing pass for the Demo Take button.
 * Intentionally introduces raaga swara drift, slight flat/sharp pitch, rhythm onset lag,
 * tempo drift, and latency spikes so the real DSP analyzer & AI coach can demonstrate
 * end-to-end mistake detection without requiring a physical microphone.
 */
export function generateDemoPerformanceFrames(song: SongTrack): PitchFrame[] {
  const raaga = getRaagaById(song.raagaId);
  const dt = 0.08; // 80ms hop for crisp preview timeline
  const frames: PitchFrame[] = [];
  const totalSteps = Math.ceil(song.duration / dt);

  for (let i = 0; i < totalSteps; i++) {
    const t = Number((i * dt).toFixed(2));
    const target = getActiveTargetNote(song.notes, t);

    if (!target) {
      frames.push({
        time: t,
        detectedHz: null,
        midi: null,
        confidence: 0,
        targetMidi: null,
        targetSwara: null,
        centsError: null,
        rms: 0.008,
        zcr: 0.02,
        spectralCentroidHz: 420,
        measuredLatencyMs: 28,
        dspProcessingMs: 3.1 + (i % 5) * 0.4,
        inRaaga: true,
        technique: 'Straight',
      });
      continue;
    }

    const noteIdx = song.notes.findIndex((n) => n.id === target.id);
    const localProgress = (t - target.startTime) / Math.max(0.1, target.duration);

    // Deterministic musical imperfections mirroring real singer mistakes:
    let semitoneOffset = 0;
    let latencyMs = 26 + Math.round(Math.sin(i * 0.35) * 7);
    let rms = 0.14;
    let zcr = 0.055;
    let centroid = 1280;

    // 1) Intentional Raaga swara slip on note #2 and #5
    if (noteIdx === 2) {
      semitoneOffset = -0.95; // lands near forbidden semitone
    } else if (noteIdx === 5) {
      semitoneOffset = 0.85; // drifts sharp toward disallowed swara
    } else if (noteIdx === 3 && localProgress < 0.38) {
      // Late onset (rhythm mistake)
      frames.push({
        time: t,
        detectedHz: null,
        midi: null,
        confidence: 0,
        targetMidi: target.midi,
        targetSwara: target.swara,
        centsError: null,
        rms: 0.01,
        zcr: 0.03,
        spectralCentroidHz: 510,
        measuredLatencyMs: 78,
        dspProcessingMs: 3.8,
        inRaaga: true,
        technique: 'Straight',
      });
      continue;
    } else if (noteIdx === 6) {
      // Mild flatness + elevated latency spike
      semitoneOffset = -0.48;
      latencyMs = 94;
      rms = 0.095;
      zcr = 0.145; // breathy drift
      centroid = 1950;
    } else if (noteIdx >= 7 && noteIdx <= 8) {
      // Slight sharp drift + vibrato energy
      semitoneOffset = 0.36 + Math.sin(t * 2 * Math.PI * 5.6) * 0.24;
      rms = target.technique === 'Belt' ? 0.22 : 0.15;
    } else {
      // Natural vocal shimmer around target pitch
      semitoneOffset =
        Math.sin(t * 2 * Math.PI * 5.2) * (target.technique === 'Vibrato' ? 0.22 : 0.07) +
        Math.sin(i * 0.8) * 0.04;
    }

    const sungMidi = target.midi + semitoneOffset;
    const detectedHz = 440 * Math.pow(2, (sungMidi - 69) / 12);
    const centsError = Math.round((sungMidi - target.midi) * 100);
    const raagaCheck = isPitchInRaaga(sungMidi, song.saMidi, raaga, 38);

    frames.push({
      time: t,
      detectedHz: Number(detectedHz.toFixed(2)),
      midi: Number(sungMidi.toFixed(3)),
      confidence: 0.91 - Math.min(0.22, Math.abs(semitoneOffset) * 0.12),
      targetMidi: target.midi,
      targetSwara: target.swara,
      centsError,
      rms,
      zcr,
      spectralCentroidHz: centroid,
      measuredLatencyMs: latencyMs,
      dspProcessingMs: Number((2.9 + Math.abs(Math.sin(i * 0.4)) * 2.2).toFixed(2)),
      inRaaga: raagaCheck.inRaaga,
      technique: target.technique === 'Belt' ? 'Belt' : zcr > 0.13 ? 'Breathy' : target.technique,
    });
  }

  return frames;
}

/**
 * Analyzes a completed singing session (microphone OR demo take) and computes
 * explicit Raaga, Rhythm, Tempo, and Latency mistakes plus DAVA/DAVA-Pro metrics.
 */
export function buildVocalReport(
  song: SongTrack,
  frames: PitchFrame[],
  mode: 'microphone' | 'demo-take'
): VocalReport {
  const raaga = getRaagaById(song.raagaId);
  const mistakes: VocalMistake[] = [];

  const voicedFrames = frames.filter((f) => f.midi !== null && f.targetMidi !== null);
  const totalVoiced = voicedFrames.length;

  // 1. Phrase-by-phrase Raaga / Pitch + Rhythm onset analysis
  const phraseTimeline: VocalReport['phraseTimeline'] = [];
  const swaraErrorBuckets = new Map<string, number[]>();
  const onsetOffsetsMs: number[] = [];

  for (const note of song.notes) {
    const noteFrames = frames.filter(
      (f) => f.time >= note.startTime && f.time <= note.startTime + note.duration
    );
    const noteVoiced = noteFrames.filter((f) => f.midi !== null);

    // Pitch accuracy within note
    const within50 = noteVoiced.filter((f) => Math.abs(f.centsError ?? 999) <= 50).length;
    const noteAcc = noteVoiced.length > 0 ? Math.round((within50 / noteVoiced.length) * 100) : 0;

    let noteErrors = 0;

    // Rhythm onset check (first voiced frame vs expected start)
    if (noteVoiced.length > 0) {
      const firstVoicedTime = noteVoiced[0].time;
      const onsetDiffMs = Math.round((firstVoicedTime - note.startTime) * 1000);
      onsetOffsetsMs.push(onsetDiffMs);

      if (Math.abs(onsetDiffMs) >= 165) {
        noteErrors++;
        const late = onsetDiffMs > 0;
        mistakes.push({
          id: `rhythm-${note.id}`,
          category: 'rhythm',
          severity: severityFromMs(Math.abs(onsetDiffMs)),
          timestamp: note.startTime,
          endTime: note.startTime + note.duration,
          lyric: note.lyric,
          targetValue: `Onset @ ${note.startTime.toFixed(2)}s`,
          sungValue: `Entered @ ${firstVoicedTime.toFixed(2)}s`,
          deviationText: `${late ? '+' : ''}${onsetDiffMs} ms ${late ? 'late' : 'early'}`,
          correctionTip: late
            ? `Anticipate the breath 1 beat before "${note.lyric}" so the consonant lands cleanly on the pulse.`
            : `Wait for the downbeat marker before attacking "${note.lyric}".`,
          targetMidi: note.midi,
        });
      }

      // Average cents error on this note
      const avgCents =
        noteVoiced.reduce((acc, f) => acc + (f.centsError ?? 0), 0) / noteVoiced.length;
      const existing = swaraErrorBuckets.get(note.swara) ?? [];
      existing.push(avgCents);
      swaraErrorBuckets.set(note.swara, existing);

      const outOfRaagaRatio =
        noteVoiced.filter((f) => !f.inRaaga).length / Math.max(1, noteVoiced.length);
      const avgSungMidi =
        noteVoiced.reduce((acc, f) => acc + (f.midi ?? note.midi), 0) / noteVoiced.length;

      // Raaga / intonation mistake
      if (outOfRaagaRatio > 0.35 || Math.abs(avgCents) >= 42) {
        noteErrors++;
        const roundedCents = Math.round(avgCents);
        const dir = roundedCents > 0 ? 'sharp' : 'flat';
        const isSwaraViolation = outOfRaagaRatio > 0.35;
        mistakes.push({
          id: `raaga-${note.id}`,
          category: 'raaga',
          severity: isSwaraViolation
            ? 'major'
            : severityFromCents(Math.abs(roundedCents)),
          timestamp: note.startTime,
          endTime: note.startTime + note.duration,
          lyric: note.lyric,
          targetValue: `${note.swara} (${midiToNoteName(note.midi)})`,
          sungValue: `${midiToSwara(avgSungMidi, song.saMidi)} (${midiToNoteName(avgSungMidi)})`,
          deviationText: `${roundedCents > 0 ? '+' : ''}${roundedCents}¢ ${dir}${
            isSwaraViolation ? ' · out of raaga' : ''
          }`,
          correctionTip: isSwaraViolation
            ? `Keep ${note.swara} strictly within ${raaga.name} (${raaga.characteristicPhrase}); ${
                roundedCents < 0 ? 'raise' : 'lower'
              } pitch by ${Math.abs(roundedCents)} cents.`
            : `Support breath flow and ${
                dir === 'flat' ? 'lift soft palate gently' : 'relax jaw tension'
              } to center ${note.swara} within ±20 cents.`,
          targetMidi: note.midi,
          sungMidi: Number(avgSungMidi.toFixed(2)),
        });
      }
    } else if (noteFrames.length > 0) {
      noteErrors++;
      mistakes.push({
        id: `rhythm-miss-${note.id}`,
        category: 'rhythm',
        severity: 'major',
        timestamp: note.startTime,
        endTime: note.startTime + note.duration,
        lyric: note.lyric,
        targetValue: `${note.swara} (${note.duration.toFixed(1)}s)`,
        sungValue: 'Unvoiced / missed',
        deviationText: 'Phrase missed',
        correctionTip: `Follow the vocal guide on "${note.lyric}" and hold steady airflow across the note.`,
        targetMidi: note.midi,
      });
    }

    phraseTimeline.push({
      label: `${note.swara} · ${note.lyric}`,
      time: note.startTime,
      pitchAccuracy: noteAcc,
      errorCount: noteErrors,
    });
  }

  // 2. Tempo drift detection (compare first-half vs second-half onset drift)
  let tempoDriftBpm = 0;
  if (onsetOffsetsMs.length >= 4) {
    const mid = Math.floor(onsetOffsetsMs.length / 2);
    const firstAvg =
      onsetOffsetsMs.slice(0, mid).reduce((a, b) => a + b, 0) / Math.max(1, mid);
    const secondAvg =
      onsetOffsetsMs.slice(mid).reduce((a, b) => a + b, 0) /
      Math.max(1, onsetOffsetsMs.length - mid);
    const deltaMs = secondAvg - firstAvg; // positive => dragging
    tempoDriftBpm = Number((-(deltaMs / 1000) * (song.bpm / 4)).toFixed(1));
    if (Math.abs(tempoDriftBpm) >= 2.2) {
      mistakes.push({
        id: 'tempo-drift',
        category: 'tempo',
        severity: Math.abs(tempoDriftBpm) >= 5 ? 'major' : 'moderate',
        timestamp: song.duration * 0.5,
        endTime: song.duration,
        lyric: 'Overall pulse',
        targetValue: `${song.bpm} BPM steady`,
        sungValue: `${(song.bpm + tempoDriftBpm).toFixed(1)} BPM`,
        deviationText: `${tempoDriftBpm > 0 ? '+' : ''}${tempoDriftBpm} BPM (${
          tempoDriftBpm > 0 ? 'rushing' : 'dragging'
        })`,
        correctionTip:
          tempoDriftBpm > 0
            ? 'Subdivide eighth-notes silently and lock phrase endings to the backing BGM pulse.'
            : 'Shorten phrase breaths slightly and focus on forward vowel momentum at the beat.',
      });
    }
  }

  // 3. Latency spikes detection
  const avgLatencyMs =
    frames.length > 0
      ? Number(
          (
            frames.reduce((acc, f) => acc + f.measuredLatencyMs, 0) / frames.length
          ).toFixed(1)
        )
      : 0;
  const maxLatencyFrame = frames.reduce<PitchFrame | null>(
    (best, f) => (!best || f.measuredLatencyMs > best.measuredLatencyMs ? f : best),
    null
  );
  if (avgLatencyMs > 55 || (maxLatencyFrame && maxLatencyFrame.measuredLatencyMs > 82)) {
    const spikeMs = maxLatencyFrame ? Math.round(maxLatencyFrame.measuredLatencyMs) : avgLatencyMs;
    mistakes.push({
      id: 'latency-spike',
      category: 'latency',
      severity: spikeMs >= 100 ? 'major' : 'moderate',
      timestamp: maxLatencyFrame?.time ?? 0,
      endTime: (maxLatencyFrame?.time ?? 0) + 1.2,
      lyric: maxLatencyFrame?.targetSwara ? `${maxLatencyFrame.targetSwara} entry` : 'Audio path',
      targetValue: '≤ 45 ms monitoring path',
      sungValue: `${spikeMs} ms peak`,
      deviationText: `+${Math.max(0, Math.round(spikeMs - 45))} ms over target`,
      correctionTip:
        'Use wired headphones instead of Bluetooth and close heavy background tabs to tighten live monitoring latency.',
    });
  }

  // 4. Aggregate DAVA & DAVA-Pro metrics
  const pitchAccurateCount = voicedFrames.filter(
    (f) => Math.abs(f.centsError ?? 999) <= 50
  ).length;
  const pitchAccuracyPct =
    totalVoiced > 0 ? Number(((pitchAccurateCount / totalVoiced) * 100).toFixed(1)) : 0;

  const raagaOkCount = voicedFrames.filter((f) => f.inRaaga).length;
  const raagaAdherencePct =
    totalVoiced > 0 ? Number(((raagaOkCount / totalVoiced) * 100).toFixed(1)) : 0;

  const meanAbsOnsetMs =
    onsetOffsetsMs.length > 0
      ? onsetOffsetsMs.reduce((a, b) => a + Math.abs(b), 0) / onsetOffsetsMs.length
      : 0;
  const rhythmStabilityPct = Number(
    Math.max(35, Math.min(100, 100 - meanAbsOnsetMs * 0.14)).toFixed(1)
  );

  // Technique distribution
  const techCounts: TechniqueScores = {
    Straight: 0,
    Trill: 0,
    Vibrato: 0,
    Belt: 0,
    Breathy: 0,
    Fry: 0,
  };
  let techMatches = 0;
  for (const f of voicedFrames) {
    techCounts[f.technique]++;
    const expected = getActiveTargetNote(song.notes, f.time);
    if (expected && expected.technique === f.technique) techMatches++;
  }
  const techDist: TechniqueScores = {
    Straight: totalVoiced ? Number(((techCounts.Straight / totalVoiced) * 100).toFixed(1)) : 0,
    Trill: totalVoiced ? Number(((techCounts.Trill / totalVoiced) * 100).toFixed(1)) : 0,
    Vibrato: totalVoiced ? Number(((techCounts.Vibrato / totalVoiced) * 100).toFixed(1)) : 0,
    Belt: totalVoiced ? Number(((techCounts.Belt / totalVoiced) * 100).toFixed(1)) : 0,
    Breathy: totalVoiced ? Number(((techCounts.Breathy / totalVoiced) * 100).toFixed(1)) : 0,
    Fry: totalVoiced ? Number(((techCounts.Fry / totalVoiced) * 100).toFixed(1)) : 0,
  };
  const dominantTechnique = (
    Object.entries(techDist) as Array<[VocalTechnique, number]>
  ).sort((a, b) => b[1] - a[1])[0][0];

  const techniqueMacroF1Proxy =
    totalVoiced > 0 ? Number(((techMatches / totalVoiced) * 100).toFixed(1)) : 0;

  const avgDspFrameMs =
    frames.length > 0
      ? Number(
          (frames.reduce((acc, f) => acc + f.dspProcessingMs, 0) / frames.length).toFixed(2)
        )
      : 3.2;

  const realTimeFactor = Number((avgDspFrameMs / 80).toFixed(4)); // 80ms hop reference

  // Aesthetic score (0..1 scale mirroring DAVA aesthetic head)
  const aestheticScore = Number(
    Math.max(
      0.35,
      Math.min(
        0.99,
        (pitchAccuracyPct * 0.4 +
          raagaAdherencePct * 0.3 +
          rhythmStabilityPct * 0.2 +
          techniqueMacroF1Proxy * 0.1) /
          100
      )
    ).toFixed(3)
  );

  const overallScore = Math.round(
    pitchAccuracyPct * 0.35 +
      raagaAdherencePct * 0.25 +
      rhythmStabilityPct * 0.25 +
      techniqueMacroF1Proxy * 0.15
  );

  const swaraDeviations = Array.from(swaraErrorBuckets.entries()).map(
    ([swara, errs]) => ({
      swara,
      avgCentsError: Math.round(errs.reduce((a, b) => a + b, 0) / errs.length),
      sampleCount: errs.length,
    })
  );

  // Sort mistakes chronologically
  mistakes.sort((a, b) => a.timestamp - b.timestamp);

  // Downsample frames to <= 96 contour points for compact localStorage persistence
  const stride = Math.max(1, Math.ceil(frames.length / 96));
  const vocalContour = frames
    .filter((_, idx) => idx % stride === 0)
    .map((f) => ({
      time: Number(f.time.toFixed(2)),
      targetMidi: f.targetMidi !== null ? Number(f.targetMidi.toFixed(2)) : null,
      userMidi: f.midi !== null ? Number(f.midi.toFixed(2)) : null,
      targetSwara: f.targetSwara,
      centsError: f.centsError,
      inRaaga: f.inRaaga,
    }));

  return {
    id: `rpt-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    songId: song.id,
    songTitle: song.title,
    raagaName: raaga.name,
    saMidi: song.saMidi,
    bpm: song.bpm,
    createdAt: new Date().toISOString(),
    mode,
    durationSec: Number(song.duration.toFixed(1)),
    overallScore,
    pitchAccuracyPct,
    raagaAdherencePct,
    rhythmStabilityPct,
    tempoDriftBpm,
    avgLatencyMs,
    avgDspFrameMs,
    realTimeFactor,
    aestheticScore,
    techniqueMacroF1Proxy,
    dominantTechnique,
    techniqueDistribution: techDist,
    swaraDeviations,
    phraseTimeline,
    vocalContour,
    mistakes,
  };
}
