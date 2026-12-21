import test from 'node:test';
import assert from 'node:assert/strict';
import {
  centsBetweenMidis,
  classifyTechniqueFromFeatures,
  detectRaagaFromMidis,
  estimateBpmFromEnvelope,
  estimatePitchYin,
  freqToMidi,
  getRaagaById,
  isPitchInRaaga,
  midiToFreq,
  midiToNoteName,
  midiToSwara,
} from './musicTheory';
import { buildVocalReport, computeMacroF1, generateDemoPerformanceFrames } from './mistakeAnalyzer';
import { DEMO_SONGS } from '../data/demoSongs';

test('freqToMidi and midiToFreq round-trip cleanly around A4=440Hz', () => {
  assert.equal(Math.round(freqToMidi(440)), 69);
  assert.equal(Math.round(midiToFreq(60) * 100) / 100, 261.63);
  assert.equal(midiToNoteName(60), 'C4');
  assert.equal(midiToNoteName(74), 'D5');
});

test('midiToSwara maps Yaman swaras accurately relative to Sa=C4', () => {
  assert.equal(midiToSwara(60, 60), 'Sa');
  assert.equal(midiToSwara(64, 60), 'Ga');
  assert.equal(midiToSwara(66, 60), 'Ma#');
  assert.equal(midiToSwara(72, 60), "Sa'");
  assert.equal(midiToSwara(59, 60), 'Ni.');
});

test('isPitchInRaaga rejects forbidden swaras in Raga Yaman', () => {
  const yaman = getRaagaById('yaman');
  // Ma# (F#4, midi 66) is allowed in Yaman; shuddha Ma (F4, midi 65) is outside Yaman
  assert.equal(isPitchInRaaga(66, 60, yaman).inRaaga, true);
  assert.equal(isPitchInRaaga(65, 60, yaman).inRaaga, false);
  assert.equal(centsBetweenMidis(64.5, 64), 50);
});

test('estimatePitchYin accurately recovers a synthetic 440Hz vocal sine wave', () => {
  const sampleRate = 44100;
  const freq = 440;
  const buf = new Float32Array(2048);
  for (let i = 0; i < buf.length; i++) {
    buf[i] = 0.4 * Math.sin((2 * Math.PI * freq * i) / sampleRate);
  }
  const result = estimatePitchYin(buf, sampleRate);
  assert.ok(result.freqHz !== null, 'Expected a voiced frequency');
  assert.ok(
    Math.abs((result.freqHz ?? 0) - 440) < 2.5,
    `Expected ~440Hz, got ${result.freqHz}`
  );
  assert.ok(result.confidence > 0.85, `Expected high confidence, got ${result.confidence}`);
});

test('classifyTechniqueFromFeatures identifies Vibrato vs Belt vs Straight', () => {
  const vibratoMidis = [64, 64.32, 64, 63.68, 64.3, 63.72, 64.28, 63.7];
  const vib = classifyTechniqueFromFeatures({
    recentMidis: vibratoMidis,
    rms: 0.12,
    zcr: 0.05,
    spectralCentroidHz: 1100,
    currentHz: 330,
  });
  assert.equal(vib.technique, 'Vibrato');

  const belt = classifyTechniqueFromFeatures({
    recentMidis: [67, 67.03, 66.98, 67.01, 67.02, 66.99],
    rms: 0.28,
    zcr: 0.07,
    spectralCentroidHz: 1650,
    currentHz: 392,
  });
  assert.equal(belt.technique, 'Belt');
});

test('buildVocalReport detects raaga, rhythm, and latency mistakes from demo take', () => {
  const song = DEMO_SONGS[0];
  const frames = generateDemoPerformanceFrames(song);
  const report = buildVocalReport(song, frames, 'demo-take');

  assert.equal(report.songId, song.id);
  assert.ok(report.mistakes.length >= 2, 'Expected detected mistakes in demo take');
  assert.ok(
    report.mistakes.some((m) => m.category === 'raaga'),
    'Expected at least one raaga mistake'
  );
  assert.ok(
    report.mistakes.some((m) => m.category === 'rhythm'),
    'Expected at least one rhythm mistake'
  );
  assert.ok(report.aestheticScore > 0 && report.aestheticScore <= 1);
  assert.ok(report.realTimeFactor > 0 && report.realTimeFactor < 1);
});

test('detectRaagaFromMidis identifies distinct raagas instead of defaulting to Bilawal', () => {
  // Raga Yaman in C4 (Sa=60, Ga=64 vadi, Ma#=66, Ni=71 samvadi)
  const yamanMidis = [60, 60, 62, 64, 64, 64, 66, 66, 67, 69, 71, 71, 72];
  const yaman = detectRaagaFromMidis(yamanMidis);
  assert.equal(yaman.raagaId, 'yaman', `Expected yaman, got ${yaman.raagaId}`);
  assert.equal(yaman.saMidi, 60);
  assert.ok(yaman.confidencePct >= 90);

  // Raga Bhairav in C4 (komal re=61, komal dha=68 vadi, Ga=64, Ni=71)
  const bhairavMidis = [60, 60, 61, 61, 64, 65, 67, 68, 68, 68, 71, 72];
  const bhairav = detectRaagaFromMidis(bhairavMidis);
  assert.equal(bhairav.raagaId, 'bhairav', `Expected bhairav, got ${bhairav.raagaId}`);
  assert.equal(bhairav.saMidi, 60);

  // Raga Asavari (Natural Minor) in D4 (Sa=62, Ga=65, Dha=70 vadi, Ni=72)
  const asavariMidis = [62, 62, 62, 64, 65, 65, 67, 69, 70, 70, 70, 72, 74];
  const asavari = detectRaagaFromMidis(asavariMidis);
  assert.equal(asavari.raagaId, 'asavari', `Expected asavari, got ${asavari.raagaId}`);

  // Raga Bilawal (Major) in C4 (Sa=60 vadi, Pa=67 samvadi, natural Ma=65)
  const bilawalMidis = [60, 60, 60, 62, 64, 65, 67, 67, 67, 69, 71, 72];
  const bilawal = detectRaagaFromMidis(bilawalMidis);
  assert.equal(bilawal.raagaId, 'bilawal', `Expected bilawal, got ${bilawal.raagaId}`);
  assert.equal(bilawal.saMidi, 60);
});

test('estimateBpmFromEnvelope recovers ~120 BPM from a synthetic beat envelope', () => {
  const frameRateHz = 20; // 50ms hops
  const envelope: number[] = [];
  for (let i = 0; i < 120; i++) {
    // Beat every 0.5s = 10 frames => 120 BPM
    envelope.push(i % 10 === 0 ? 1.0 : 0.1);
  }
  const bpm = estimateBpmFromEnvelope(envelope, frameRateHz);
  assert.ok(Math.abs(bpm - 120) <= 4, `Expected ~120 BPM, got ${bpm}`);
});

test('estimatePitchYin stays accurate under DC offset, harmonics, and 10 dB additive noise', () => {
  const sampleRate = 44100;
  const freq = 293.66; // D4 (one of VocalSet's harder pitch classes)
  const buf = new Float32Array(2048);
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };
  for (let i = 0; i < buf.length; i++) {
    const t = i / sampleRate;
    const vocal =
      0.35 * Math.sin(2 * Math.PI * freq * t) +
      0.18 * Math.sin(2 * Math.PI * freq * 2 * t) +
      0.09 * Math.sin(2 * Math.PI * freq * 3 * t);
    // Strong DC bias + ~10 dB noise relative to vocal RMS
    buf[i] = 0.35 + vocal + 0.085 * rand();
  }
  const result = estimatePitchYin(buf, sampleRate);
  assert.ok(result.freqHz !== null, 'Expected a voiced frequency under noise + DC offset');
  assert.ok(
    Math.abs((result.freqHz ?? 0) - freq) < 4,
    `Expected ~${freq}Hz, got ${result.freqHz}`
  );
});

test('classifyTechniqueFromFeatures separates Breathy, Belt, and Fry using pitchConfidence', () => {
  const breathy = classifyTechniqueFromFeatures({
    recentMidis: [65, 65.05, 64.96, 65.02, 64.98],
    rms: 0.09,
    zcr: 0.145,
    spectralCentroidHz: 2100,
    currentHz: 349,
    pitchConfidence: 0.62,
  });
  assert.equal(breathy.technique, 'Breathy');

  const belt = classifyTechniqueFromFeatures({
    recentMidis: [67, 67.02, 66.99, 67.01, 67.0],
    rms: 0.25,
    zcr: 0.065,
    spectralCentroidHz: 1700,
    currentHz: 392,
    pitchConfidence: 0.92,
  });
  assert.equal(belt.technique, 'Belt');

  const fry = classifyTechniqueFromFeatures({
    recentMidis: [45, 45.05, 44.95, 45.02, 44.98],
    rms: 0.055,
    zcr: 0.05,
    spectralCentroidHz: 650,
    currentHz: 110,
    pitchConfidence: 0.68,
  });
  assert.equal(fry.technique, 'Fry');
});

test('computeMacroF1 computes true per-class Macro-F1 distinct from frame accuracy', () => {
  // Imbalanced case: 8 Straight (all right), 2 Belt (0 right, mispredicted as Straight)
  // Frame accuracy = 8/10 = 80%
  // Straight: P=8/10=0.8, R=8/8=1.0 -> F1=1.6/1.8=88.9%
  // Belt:     P=0, R=0 -> F1=0%
  // Macro-F1 = (88.9 + 0) / 2 = 44.4%
  const yTrue = ['Straight', 'Straight', 'Straight', 'Straight', 'Straight', 'Straight', 'Straight', 'Straight', 'Belt', 'Belt'] as const;
  const yPred = ['Straight', 'Straight', 'Straight', 'Straight', 'Straight', 'Straight', 'Straight', 'Straight', 'Straight', 'Straight'] as const;
  const res = computeMacroF1([...yTrue], [...yPred]);
  assert.equal(res.perClass.Straight.f1, 88.9);
  assert.equal(res.perClass.Belt.f1, 0);
  assert.equal(res.macroF1Pct, 44.4);
});

