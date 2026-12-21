export type VocalTechnique =
  | 'Straight'
  | 'Trill'
  | 'Vibrato'
  | 'Belt'
  | 'Breathy'
  | 'Fry';

export type MistakeCategory = 'raaga' | 'rhythm' | 'tempo' | 'latency';

export type MistakeSeverity = 'minor' | 'moderate' | 'major';

export type AppView = 'studio' | 'sing' | 'reports' | 'benchmarks';

export interface MelodyNote {
  id: string;
  startTime: number; // seconds
  duration: number; // seconds
  midi: number; // e.g. 60 = C4
  lyric: string;
  swara: string; // e.g. Sa, Re, Ga, Ma#, Pa
  technique: VocalTechnique;
}

export interface LyricLine {
  time: number;
  endTime: number;
  text: string;
  swaras: string;
}

export interface RaagaDefinition {
  id: string;
  name: string;
  westernEquivalent: string;
  description: string;
  allowedSemitones: number[]; // relative to Sa (0..11)
  vadi: number; // primary note semitone
  samvadi: number; // secondary note semitone
  characteristicPhrase: string;
}

export interface SongTrack {
  id: string;
  title: string;
  artist: string;
  source: 'demo' | 'uploaded';
  raagaId: string;
  saMidi: number; // tonic MIDI (e.g. 60 for C4, 62 for D4)
  bpm: number;
  duration: number; // seconds
  keyLabel: string;
  vocalStyle: string;
  notes: MelodyNote[];
  lyrics: LyricLine[];
  audioFileName?: string;
  audioDataUrl?: string; // transient in-memory object URL (never persisted to localStorage)
  mimeType?: string;
  songLanguage?: string; // e.g. 'en', 'te', 'hi', 'ta', 'auto'
  detectedLanguage?: string; // e.g. 'en', 'te', 'hi', 'ta', etc.
  lyricsDisplayLanguage?: string; // resolved display language code
  lyricsInEnglish?: LyricLine[]; // phonetic English transliteration (same pronunciation, not translated)
  localizedLyrics?: Record<string, LyricLine[]>; // native script lyrics per language code
  separationApplied: boolean;
  raagaConfidencePct?: number; // acoustic pitch-class match confidence (0..100)
  firstVocalTimeSec?: number; // detected end of instrumental intro (seconds)
  stemProfile?: {
    vocalEnergyRatio: number;
    bgmEnergyRatio: number;
    estimatedSnrDb: number;
    detectedPitchRange: string;
  };
}

export interface PitchFrame {
  time: number; // song time in seconds
  detectedHz: number | null;
  midi: number | null;
  confidence: number; // 0..1
  targetMidi: number | null;
  targetSwara: string | null;
  centsError: number | null; // signed cents: + sharp, - flat
  rms: number;
  zcr: number;
  spectralCentroidHz: number;
  measuredLatencyMs: number;
  dspProcessingMs: number;
  inRaaga: boolean;
  technique: VocalTechnique;
}

export interface VocalMistake {
  id: string;
  category: MistakeCategory;
  severity: MistakeSeverity;
  timestamp: number; // seconds
  endTime: number;
  lyric: string;
  targetValue: string;
  sungValue: string;
  deviationText: string;
  correctionTip: string;
  targetMidi?: number;
  sungMidi?: number;
}

export interface TechniqueScores {
  Straight: number;
  Trill: number;
  Vibrato: number;
  Belt: number;
  Breathy: number;
  Fry: number;
}

export interface CoachingPlan {
  summary: string;
  priorityFocus: string;
  breathingTip: string;
  raagaGuidance: string;
  rhythmAndTempoTip: string;
  latencyAdvice: string;
  techniqueCue: string;
  drills: Array<{
    title: string;
    duration: string;
    steps: string;
    targetMetric: string;
  }>;
  encouragement: string;
  generatedAt: string;
}

export interface VocalContourPoint {
  time: number;
  targetMidi: number | null;
  userMidi: number | null;
  targetSwara: string | null;
  centsError: number | null;
  inRaaga: boolean;
}

export interface AiSuggestionResponse {
  question: string;
  answer: string;
  focusArea: string;
  practiceStep: string;
  suggestedDrill: string;
  answeredInLanguage: string;
}

export interface VocalReport {
  id: string;
  songId: string;
  songTitle: string;
  raagaName: string;
  saMidi?: number;
  bpm: number;
  createdAt: string;
  mode: 'microphone' | 'demo-take';
  durationSec: number;
  overallScore: number; // 0..100
  pitchAccuracyPct: number; // within ±50 cents (Top-3 musical window)
  raagaAdherencePct: number; // % voiced frames matching allowed swaras
  rhythmStabilityPct: number;
  tempoDriftBpm: number;
  avgLatencyMs: number;
  avgDspFrameMs: number;
  realTimeFactor: number;
  aestheticScore: number; // 0..1 scale (DAVA aesthetic head)
  techniqueMacroF1Proxy: number; // % alignment with expected song techniques
  dominantTechnique: VocalTechnique;
  techniqueDistribution: TechniqueScores;
  swaraDeviations: Array<{
    swara: string;
    avgCentsError: number;
    sampleCount: number;
  }>;
  phraseTimeline: Array<{
    label: string;
    time: number;
    pitchAccuracy: number;
    errorCount: number;
  }>;
  vocalContour?: VocalContourPoint[];
  mistakes: VocalMistake[];
  coachingPlan?: CoachingPlan;
}
