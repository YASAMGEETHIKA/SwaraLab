import { SongTrack, VocalReport } from '../types/vocal';
import { buildVocalReport, generateDemoPerformanceFrames } from '../utils/mistakeAnalyzer';

export const DEMO_SONGS: SongTrack[] = [
  {
    id: 'yaman-alap',
    title: 'Raga Yaman — Evening Alap',
    artist: 'SwaraLab Studio Guide',
    source: 'demo',
    raagaId: 'yaman',
    saMidi: 60, // C4
    bpm: 84,
    duration: 14.4,
    keyLabel: 'Sa = C4 · Lydian',
    vocalStyle: 'Classical Alap & Meend',
    separationApplied: true,
    stemProfile: {
      vocalEnergyRatio: 0.62,
      bgmEnergyRatio: 0.38,
      estimatedSnrDb: 18.4,
      detectedPitchRange: 'C4 – C5',
    },
    lyrics: [
      {
        time: 0.0,
        endTime: 3.1,
        text: 'Ni Re — breathe calm and enter softly',
        swaras: 'Ni. · Re',
      },
      {
        time: 3.1,
        endTime: 7.2,
        text: 'Ga Ma# Pa — open into glowing Yaman',
        swaras: 'Ga · Ma# · Pa',
      },
      {
        time: 7.2,
        endTime: 11.1,
        text: "Dha Ni Sa' — lift gently to the upper tonic",
        swaras: "Dha · Ni · Sa'",
      },
      {
        time: 11.1,
        endTime: 14.4,
        text: 'Pa to Ga — glide smoothly home to rest',
        swaras: 'Pa · Ga',
      },
    ],
    songLanguage: 'en',
    detectedLanguage: 'en',
    lyricsInEnglish: [
      { time: 0.0, endTime: 3.1, text: 'Ni Re — breathe calm and enter softly', swaras: 'Ni. · Re' },
      { time: 3.1, endTime: 7.2, text: 'Ga Ma# Pa — open into glowing Yaman', swaras: 'Ga · Ma# · Pa' },
      { time: 7.2, endTime: 11.1, text: "Dha Ni Sa' — lift gently to the upper tonic", swaras: "Dha · Ni · Sa'" },
      { time: 11.1, endTime: 14.4, text: 'Pa to Ga — glide smoothly home to rest', swaras: 'Pa · Ga' },
    ],
    localizedLyrics: {
      en: [
        { time: 0.0, endTime: 3.1, text: 'Ni Re — breathe calm and enter softly', swaras: 'Ni. · Re' },
        { time: 3.1, endTime: 7.2, text: 'Ga Ma# Pa — open into glowing Yaman', swaras: 'Ga · Ma# · Pa' },
        { time: 7.2, endTime: 11.1, text: "Dha Ni Sa' — lift gently to the upper tonic", swaras: "Dha · Ni · Sa'" },
        { time: 11.1, endTime: 14.4, text: 'Pa to Ga — glide smoothly home to rest', swaras: 'Pa · Ga' },
      ],
    },
    notes: [
      { id: 'y1', startTime: 0.4, duration: 1.3, midi: 59, lyric: 'Ni', swara: 'Ni.', technique: 'Straight' },
      { id: 'y2', startTime: 1.8, duration: 1.2, midi: 62, lyric: 'Re', swara: 'Re', technique: 'Vibrato' },
      { id: 'y3', startTime: 3.1, duration: 1.3, midi: 64, lyric: 'Ga', swara: 'Ga', technique: 'Straight' },
      { id: 'y4', startTime: 4.5, duration: 1.2, midi: 66, lyric: 'Ma#', swara: 'Ma#', technique: 'Vibrato' },
      { id: 'y5', startTime: 5.8, duration: 1.2, midi: 67, lyric: 'Pa', swara: 'Pa', technique: 'Straight' },
      { id: 'y6', startTime: 7.2, duration: 1.2, midi: 69, lyric: 'Dha', swara: 'Dha', technique: 'Vibrato' },
      { id: 'y7', startTime: 8.5, duration: 1.1, midi: 71, lyric: 'Ni', swara: 'Ni', technique: 'Belt' },
      { id: 'y8', startTime: 9.7, duration: 1.3, midi: 72, lyric: "Sa'", swara: "Sa'", technique: 'Belt' },
      { id: 'y9', startTime: 11.1, duration: 1.2, midi: 67, lyric: 'Pa', swara: 'Pa', technique: 'Vibrato' },
      { id: 'y10', startTime: 12.4, duration: 1.5, midi: 64, lyric: 'Ga', swara: 'Ga', technique: 'Straight' },
    ],
  },
  {
    id: 'bhairav-bandish',
    title: 'Raga Bhairav — Morning Bandish',
    artist: 'SwaraLab Studio Guide',
    source: 'demo',
    raagaId: 'bhairav',
    saMidi: 62, // D4
    bpm: 108,
    duration: 12.8,
    keyLabel: 'Sa = D4 · Komal re/dha',
    vocalStyle: 'Dawn Bandish & Gamaka',
    separationApplied: true,
    stemProfile: {
      vocalEnergyRatio: 0.58,
      bgmEnergyRatio: 0.42,
      estimatedSnrDb: 16.2,
      detectedPitchRange: 'D4 – D5',
    },
    songLanguage: 'hi',
    detectedLanguage: 'hi',
    lyrics: [
      {
        time: 0.0,
        endTime: 2.6,
        text: 'Jaago jaago re prabhat bela',
        swaras: 'Ga · Ma',
      },
      {
        time: 2.6,
        endTime: 6.4,
        text: 'Komal dhaivat madhur bajao',
        swaras: 'dha · dha · Pa',
      },
      {
        time: 6.4,
        endTime: 9.9,
        text: 'Aayi sundar bhor suhani re',
        swaras: 'Ma · Ga · re',
      },
      {
        time: 9.9,
        endTime: 12.8,
        text: 'Shant sur mein Sa par aao',
        swaras: 're · Sa',
      },
    ],
    lyricsInEnglish: [
      { time: 0.0, endTime: 2.6, text: 'Jaago jaago re prabhat bela', swaras: 'Ga · Ma' },
      { time: 2.6, endTime: 6.4, text: 'Komal dhaivat madhur bajao', swaras: 'dha · dha · Pa' },
      { time: 6.4, endTime: 9.9, text: 'Aayi sundar bhor suhani re', swaras: 'Ma · Ga · re' },
      { time: 9.9, endTime: 12.8, text: 'Shant sur mein Sa par aao', swaras: 're · Sa' },
    ],
    localizedLyrics: {
      hi: [
        { time: 0.0, endTime: 2.6, text: 'जागो जागो रे प्रभात बेला', swaras: 'Ga · Ma' },
        { time: 2.6, endTime: 6.4, text: 'कोमल धैवत मधुर बजाओ', swaras: 'dha · dha · Pa' },
        { time: 6.4, endTime: 9.9, text: 'आई सुंदर भोर सुहानी रे', swaras: 'Ma · Ga · re' },
        { time: 9.9, endTime: 12.8, text: 'शांत सुर में सा पर आओ', swaras: 're · Sa' },
      ],
    },
    notes: [
      { id: 'b1', startTime: 0.4, duration: 1.0, midi: 66, lyric: 'Jaa', swara: 'Ga', technique: 'Straight' },
      { id: 'b2', startTime: 1.5, duration: 1.0, midi: 67, lyric: 'go', swara: 'Ma', technique: 'Vibrato' },
      { id: 'b3', startTime: 2.6, duration: 1.1, midi: 70, lyric: 're', swara: 'dha', technique: 'Trill' },
      { id: 'b4', startTime: 3.8, duration: 1.0, midi: 70, lyric: 'pra', swara: 'dha', technique: 'Vibrato' },
      { id: 'b5', startTime: 4.9, duration: 1.2, midi: 69, lyric: 'bhaa', swara: 'Pa', technique: 'Belt' },
      { id: 'b6', startTime: 6.4, duration: 1.1, midi: 67, lyric: 'Aa', swara: 'Ma', technique: 'Straight' },
      { id: 'b7', startTime: 7.6, duration: 1.0, midi: 66, lyric: 'yi', swara: 'Ga', technique: 'Vibrato' },
      { id: 'b8', startTime: 8.7, duration: 1.1, midi: 63, lyric: 'bhor', swara: 're', technique: 'Trill' },
      { id: 'b9', startTime: 9.9, duration: 1.0, midi: 63, lyric: 'haa', swara: 're', technique: 'Vibrato' },
      { id: 'b10', startTime: 11.0, duration: 1.4, midi: 62, lyric: 'Sa', swara: 'Sa', technique: 'Straight' },
    ],
  },
  {
    id: 'vocalset-drill',
    title: 'VocalSet Drill — Vibrato & Belt',
    artist: 'DAVA Benchmark Reference',
    source: 'demo',
    raagaId: 'bilawal',
    saMidi: 60, // C4
    bpm: 96,
    duration: 13.0,
    keyLabel: 'C Major · C4–D5',
    vocalStyle: 'Multi-Technique Calibration',
    separationApplied: true,
    stemProfile: {
      vocalEnergyRatio: 0.71,
      bgmEnergyRatio: 0.29,
      estimatedSnrDb: 22.0,
      detectedPitchRange: 'C4 – D5',
    },
    songLanguage: 'te',
    detectedLanguage: 'te',
    lyrics: [
      {
        time: 0.0,
        endTime: 2.8,
        text: 'Sa Ri — shuddhamaina swaramto paiki levandi',
        swaras: 'Sa · Re',
      },
      {
        time: 2.8,
        endTime: 6.6,
        text: 'Ga Ma Pa — sthiramaina kampanamto paadandi',
        swaras: 'Ga · Ma · Pa',
      },
      {
        time: 6.6,
        endTime: 10.3,
        text: "Dha Ni Sa' — taarasthaayilo prakaashavantanga paadandi",
        swaras: "Dha · Ni · Sa'",
      },
      {
        time: 10.3,
        endTime: 13.0,
        text: 'Pa swarampai mruduvuga muginchandi',
        swaras: "Re' · Pa",
      },
    ],
    lyricsInEnglish: [
      { time: 0.0, endTime: 2.8, text: 'Sa Ri — shuddhamaina swaramto paiki levandi', swaras: 'Sa · Re' },
      { time: 2.8, endTime: 6.6, text: 'Ga Ma Pa — sthiramaina kampanamto paadandi', swaras: 'Ga · Ma · Pa' },
      { time: 6.6, endTime: 10.3, text: "Dha Ni Sa' — taarasthaayilo prakaashavantanga paadandi", swaras: "Dha · Ni · Sa'" },
      { time: 10.3, endTime: 13.0, text: 'Pa swarampai mruduvuga muginchandi', swaras: "Re' · Pa" },
    ],
    localizedLyrics: {
      te: [
        { time: 0.0, endTime: 2.8, text: 'స రి — శుద్ధమైన స్వరంతో పైకి లేవండి', swaras: 'Sa · Re' },
        { time: 2.8, endTime: 6.6, text: 'గ మ ప — స్థిరమైన కంపనంతో పాడండి', swaras: 'Ga · Ma · Pa' },
        { time: 6.6, endTime: 10.3, text: 'ద ని స\' — తారాస్థాయిలో ప్రకాశవంతంగా పాడండి', swaras: "Dha · Ni · Sa'" },
        { time: 10.3, endTime: 13.0, text: 'ప స్వరంపై మృదువుగా ముగించండి', swaras: "Re' · Pa" },
      ],
    },
    notes: [
      { id: 'v1', startTime: 0.4, duration: 1.1, midi: 60, lyric: 'Ah', swara: 'Sa', technique: 'Straight' },
      { id: 'v2', startTime: 1.6, duration: 1.1, midi: 62, lyric: 'Ee', swara: 'Re', technique: 'Straight' },
      { id: 'v3', startTime: 2.8, duration: 1.2, midi: 64, lyric: 'Oh', swara: 'Ga', technique: 'Vibrato' },
      { id: 'v4', startTime: 4.1, duration: 1.0, midi: 65, lyric: 'Ah', swara: 'Ma', technique: 'Vibrato' },
      { id: 'v5', startTime: 5.2, duration: 1.1, midi: 67, lyric: 'La', swara: 'Pa', technique: 'Belt' },
      { id: 'v6', startTime: 6.6, duration: 1.1, midi: 69, lyric: 'La', swara: 'Dha', technique: 'Belt' },
      { id: 'v7', startTime: 7.8, duration: 1.1, midi: 71, lyric: 'Oh', swara: 'Ni', technique: 'Belt' },
      { id: 'v8', startTime: 9.0, duration: 1.2, midi: 72, lyric: 'Ah', swara: "Sa'", technique: 'Trill' },
      { id: 'v9', startTime: 10.3, duration: 1.0, midi: 74, lyric: 'Ha', swara: "Re'", technique: 'Breathy' },
      { id: 'v10', startTime: 11.4, duration: 1.3, midi: 67, lyric: 'Mm', swara: 'Pa', technique: 'Straight' },
    ],
  },
];

export function createInitialSeedReports(): VocalReport[] {
  const yamanReport = buildVocalReport(
    DEMO_SONGS[0],
    generateDemoPerformanceFrames(DEMO_SONGS[0]),
    'demo-take'
  );
  yamanReport.id = 'seed-rpt-yaman';
  yamanReport.createdAt = '2026-12-17T18:20:00.000Z';

  const bhairavReport = buildVocalReport(
    DEMO_SONGS[1],
    generateDemoPerformanceFrames(DEMO_SONGS[1]),
    'demo-take'
  );
  bhairavReport.id = 'seed-rpt-bhairav';
  bhairavReport.createdAt = '2026-12-16T08:45:00.000Z';
  bhairavReport.overallScore = Math.min(96, bhairavReport.overallScore + 8);
  bhairavReport.pitchAccuracyPct = Math.min(95, bhairavReport.pitchAccuracyPct + 9);

  return [yamanReport, bhairavReport];
}
