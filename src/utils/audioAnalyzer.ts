import { MelodyNote } from '../types/vocal';
import {
  DetectedRaagaResult,
  detectRaagaFromMidis,
  estimateBpmFromEnvelope,
  estimatePitchYin,
  freqToMidi,
  midiToNoteName,
  midiToSwara,
} from './musicTheory';

export interface AnalyzedAudioTrack {
  durationSec: number;
  bpm: number;
  raaga: DetectedRaagaResult;
  firstVocalTimeSec: number;
  detectedPitchRange: string;
  vocalEnergyRatio: number;
  bgmEnergyRatio: number;
  estimatedSnrDb: number;
  guideNotes: MelodyNote[];
}

/**
 * Decodes an uploaded audio File locally in the browser and runs real YIN F0 pitch tracking,
 * tonic/raaga classification, onset-based BPM estimation, and first-vocal-entry detection.
 */
export async function analyzeUploadedAudio(file: File): Promise<AnalyzedAudioTrack> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();

  try {
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const durationSec = Math.max(1, Math.min(240, audioBuffer.duration));
    const sr = audioBuffer.sampleRate;

    // Mix down to mono
    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : null;
    const totalSamples = Math.min(ch0.length, Math.floor(sr * 180)); // analyze up to first 3 min
    const mono = new Float32Array(totalSamples);
    if (ch1) {
      for (let i = 0; i < totalSamples; i++) mono[i] = (ch0[i] + ch1[i]) * 0.5;
    } else {
      mono.set(ch0.subarray(0, totalSamples));
    }

    // 1. Sampled RMS energy envelope (every 50ms) for BPM + vocal onset detection
    const envHop = Math.max(1, Math.floor(sr * 0.05));
    const envRate = sr / envHop;
    const envelope: number[] = [];
    let maxRms = 0.001;
    for (let i = 0; i + envHop <= totalSamples; i += envHop) {
      let sq = 0;
      for (let j = 0; j < envHop; j++) {
        const s = mono[i + j];
        sq += s * s;
      }
      const rms = Math.sqrt(sq / envHop);
      envelope.push(rms);
      if (rms > maxRms) maxRms = rms;
    }

    const bpm = estimateBpmFromEnvelope(envelope, envRate);

    // 2. Pitch tracking with YIN across evenly spaced windows (up to ~140 frames for speed)
    const winSize = 2048;
    const targetFrames = 140;
    const hop = Math.max(winSize, Math.floor((totalSamples - winSize) / Math.max(1, targetFrames)));
    const voicedFrames: Array<{ time: number; midi: number; confidence: number; rms: number }> = [];

    for (let start = 0; start + winSize <= totalSamples; start += hop) {
      const slice = mono.subarray(start, start + winSize);
      let sq = 0;
      for (let j = 0; j < winSize; j++) sq += slice[j] * slice[j];
      const rms = Math.sqrt(sq / winSize);
      if (rms < maxRms * 0.14) continue;

      const pitch = estimatePitchYin(slice, sr, {
        minHz: 85,
        maxHz: 950,
        threshold: 0.18,
        rmsGate: maxRms * 0.12,
      });
      if (pitch.freqHz !== null && pitch.confidence >= 0.58) {
        voicedFrames.push({
          time: Number((start / sr).toFixed(2)),
          midi: freqToMidi(pitch.freqHz),
          confidence: pitch.confidence,
          rms,
        });
      }
    }

    // 3. Detect exact Raaga & Sa (tonic) from the real F0 histogram
    const raaga = detectRaagaFromMidis(voicedFrames.map((f) => f.midi));

    // 4. Estimate first vocal entry time (first region with strong vocal-range pitch & sustained energy)
    let firstVocalTimeSec = 0;
    if (voicedFrames.length > 0) {
      const strongFrames = voicedFrames.filter(
        (f) => f.rms >= maxRms * 0.28 && f.confidence >= 0.68 && f.midi >= 48 && f.midi <= 82
      );
      // Require 2 nearby vocal-range frames when possible to ignore brief intro percussive hits
      let entry = strongFrames[0] ?? voicedFrames[0];
      for (let i = 0; i < strongFrames.length - 1; i++) {
        if (strongFrames[i + 1].time - strongFrames[i].time <= 1.2) {
          entry = strongFrames[i];
          break;
        }
      }
      firstVocalTimeSec = Number(Math.max(0, entry.time).toFixed(1));
    }

    // 5. Pitch range & rough SNR estimate
    let detectedPitchRange = 'Auto-detected';
    if (voicedFrames.length >= 3) {
      const sorted = voicedFrames.map((f) => f.midi).sort((a, b) => a - b);
      const low = sorted[Math.floor(sorted.length * 0.1)];
      const high = sorted[Math.floor(sorted.length * 0.9)];
      detectedPitchRange = `${midiToNoteName(low)} – ${midiToNoteName(high)}`;
    }

    const sortedEnv = [...envelope].sort((a, b) => a - b);
    const noiseFloor = Math.max(1e-4, sortedEnv[Math.floor(sortedEnv.length * 0.15)] ?? 1e-4);
    const signalLevel = Math.max(noiseFloor * 1.5, sortedEnv[Math.floor(sortedEnv.length * 0.85)] ?? 0.1);
    const estimatedSnrDb = Number(
      Math.max(6, Math.min(34, 20 * Math.log10(signalLevel / noiseFloor))).toFixed(1)
    );

    const voicedRatio =
      envelope.length > 0
        ? Math.max(0.32, Math.min(0.82, voicedFrames.length / Math.max(1, targetFrames * 0.9)))
        : 0.56;

    // 6. Build up to 12 reference melody guide notes directly from tracked vocal contour
    const guideNotes: MelodyNote[] = [];
    const span = Math.min(durationSec, 28);
    const windowFrames = voicedFrames.filter((f) => f.time <= span);
    const desiredNotes = Math.min(12, Math.max(6, windowFrames.length));
    if (windowFrames.length > 0) {
      const chunk = Math.max(1, Math.floor(windowFrames.length / desiredNotes));
      for (let i = 0; i < windowFrames.length && guideNotes.length < 12; i += chunk) {
        const group = windowFrames.slice(i, i + chunk);
        const avgMidi = Math.round(group.reduce((a, b) => a + b.midi, 0) / group.length);
        const startT = group[0].time;
        const nextStart =
          i + chunk < windowFrames.length ? windowFrames[i + chunk].time : Math.min(durationSec, startT + 1.2);
        const dur = Math.max(0.45, Math.min(2.4, nextStart - startT - 0.05));
        const swara = midiToSwara(avgMidi, raaga.saMidi);
        guideNotes.push({
          id: `up-n${guideNotes.length}`,
          startTime: Number(startT.toFixed(2)),
          duration: Number(dur.toFixed(2)),
          midi: avgMidi,
          lyric: swara,
          swara,
          technique: 'Straight',
        });
      }
    }

    return {
      durationSec: Number(durationSec.toFixed(1)),
      bpm,
      raaga,
      firstVocalTimeSec,
      detectedPitchRange,
      vocalEnergyRatio: Number(voicedRatio.toFixed(2)),
      bgmEnergyRatio: Number((1 - voicedRatio).toFixed(2)),
      estimatedSnrDb,
      guideNotes,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}
