import { MistakeCategory, MistakeSeverity, VocalMistake } from '../types/vocal';

export interface MistakeUiStrings {
  categories: Record<MistakeCategory, string>;
  filterAll: string;
  severities: Record<MistakeSeverity, string>;
  majShort: string;
  modShort: string;
  minShort: string;
  cleanLabel: string;
  targetLabel: string;
  sungLabel: string;
  hearCorrection: string;
  viewFullReport: string;
  getAiCorrection: string;
  generatingCoaching: string;
  speakCue: string;
  speaking: string;
  mistakeLogTitle: string;
  aiCoachTitle: string;
  noMistakesInCat: string;
  noSessionYet: string;
  // Report KPI & section labels
  kpiOverall: string;
  kpiPitch: string;
  kpiRaaga: string;
  kpiRhythm: string;
  kpiAesthetic: string;
  kpiLatency: string;
  swaraDeviationTitle: string;
  swaraAxisHint: string;
  phraseAccuracyTitle: string;
  techniqueDistTitle: string;
  dominantLabel: string;
  mistakesTableTitle: string;
  noMistakesRecorded: string;
  colTime: string;
  colCategory: string;
  colPhrase: string;
  colDeviation: string;
  colTip: string;
  exportJson: string;
  printReport: string;
  deleteLabel: string;
  confirmDelete: string;
  cancelLabel: string;
  searchPlaceholder: string;
  filterMic: string;
  filterDemo: string;
  savedAiSummary: string;
  priorityFocusLabel: string;
  refSongLabel: string;
  userSingingLabel: string;
  mistakeZoneLabel: string;
  unitNotes: string;
  unitHz: string;
  hoverHint: string;
  summaryWord: string;
  raagaGuidance: string;
  rhythmTempoLabel: string;
  breathTechniqueLabel: string;
  latencyFixLabel: string;
  targetedDrillsLabel: string;
  goalLabel: string;
  // Live telemetry
  detectedTechLabel: string;
  dspLatencyLabel: string;
  audioLatencyLabel: string;
  currentSwaraLabel: string;
  pitchErrorLabel: string;
  issuesFoundText: (count: number) => string;
  overallPulse: string;
  audioPath: string;
}

const EN_UI: MistakeUiStrings = {
  categories: {
    raaga: 'Raaga / Pitch',
    rhythm: 'Rhythm',
    tempo: 'Tempo',
    latency: 'Latency',
  },
  filterAll: 'All',
  severities: {
    major: 'major',
    moderate: 'moderate',
    minor: 'minor',
  },
  majShort: 'maj',
  modShort: 'mod',
  minShort: 'min',
  cleanLabel: 'Clean',
  targetLabel: 'Target',
  sungLabel: 'sung',
  hearCorrection: 'Hear Correction',
  viewFullReport: 'View Full Report',
  getAiCorrection: 'Get AI Correction & Drills',
  generatingCoaching: 'Generating Coaching...',
  speakCue: 'Speak Cue',
  speaking: 'Speaking...',
  mistakeLogTitle: '04. Mistake Detection Log',
  aiCoachTitle: '05. AI Vocal Coach & Corrective Plan',
  noMistakesInCat: 'No mistakes detected in this category.',
  noSessionYet: 'No session analyzed yet',
  kpiOverall: 'Overall Score',
  kpiPitch: 'Pitch Accuracy',
  kpiRaaga: 'Raaga Adherence',
  kpiRhythm: 'Rhythm Stability',
  kpiAesthetic: 'Aesthetic (0–1)',
  kpiLatency: 'Avg Latency',
  swaraDeviationTitle: 'Swara Intonation Deviation (cents vs. 0¢ target)',
  swaraAxisHint: 'Flat (−¢) · Target (0¢) · Sharp (+¢)',
  phraseAccuracyTitle: 'Phrase-by-Phrase Pitch Accuracy (%)',
  techniqueDistTitle: 'Vocal Technique Distribution',
  dominantLabel: 'dominant',
  mistakesTableTitle: 'Detected Mistakes & Corrections',
  noMistakesRecorded: 'No mistakes recorded in this session.',
  colTime: 'Time',
  colCategory: 'Category',
  colPhrase: 'Phrase',
  colDeviation: 'Deviation',
  colTip: 'Corrective Tip',
  exportJson: 'Export JSON',
  printReport: 'Print Report',
  deleteLabel: 'Delete',
  confirmDelete: 'Confirm Delete',
  cancelLabel: 'Cancel',
  searchPlaceholder: 'Search song or raaga...',
  filterMic: 'Mic',
  filterDemo: 'Demo',
  savedAiSummary: 'Saved AI Coaching Summary',
  priorityFocusLabel: 'Priority focus',
  refSongLabel: 'Reference Song',
  userSingingLabel: 'User Singing',
  mistakeZoneLabel: 'Mistake Zone (>45¢ / off-raaga)',
  unitNotes: 'Notes / Swaras',
  unitHz: 'Frequency (Hz)',
  hoverHint: 'Hover anywhere across the vocal graph to inspect exact reference vs. sung frequency.',
  summaryWord: 'Summary',
  raagaGuidance: 'Raaga Guidance',
  rhythmTempoLabel: 'Rhythm & Tempo',
  breathTechniqueLabel: 'Breath & Technique',
  latencyFixLabel: 'Latency Fix',
  targetedDrillsLabel: 'Targeted Practice Drills',
  goalLabel: 'Goal',
  detectedTechLabel: 'Detected Technique',
  dspLatencyLabel: 'DSP Frame Latency',
  audioLatencyLabel: 'Audio Latency',
  currentSwaraLabel: 'Current Swara',
  pitchErrorLabel: 'Pitch Error',
  issuesFoundText: (c) => `${c} issues found across raaga, rhythm, tempo & latency`,
  overallPulse: 'Overall pulse',
  audioPath: 'Audio path',
};

const MISTAKE_UI_MAP: Record<string, Partial<MistakeUiStrings>> = {
  en: EN_UI,
  te: {
    categories: {
      raaga: 'రాగం / శృతి',
      rhythm: 'లయ / తాళం',
      tempo: 'వేగం (టెంపో)',
      latency: 'ఆలస్యం (లేటెన్సీ)',
    },
    filterAll: 'అన్నీ',
    severities: { major: 'ప్రధాన', moderate: 'మధ్యస్థ', minor: 'స్వల్ప' },
    majShort: 'ప్ర',
    modShort: 'మ',
    minShort: 'స్వ',
    cleanLabel: 'సరిగ్గా ఉంది',
    targetLabel: 'లక్ష్యం',
    sungLabel: 'పాడింది',
    hearCorrection: 'సరైన స్వరం వినండి',
    viewFullReport: 'పూర్తి రిపోర్ట్ చూడండి',
    getAiCorrection: 'AI సలహాలు & సాధన పొందండి',
    generatingCoaching: 'AI సలహా తయారవుతోంది...',
    speakCue: 'మాట్లాడి వినిపించు',
    speaking: 'వినిపిస్తోంది...',
    mistakeLogTitle: '04. గుర్తించిన తప్పుల వివరాలు',
    aiCoachTitle: '05. AI గాత్ర శిక్షకుడు & దిద్దుబాటు ప్రణాళిక',
    noMistakesInCat: 'ఈ విభాగంలో ఎలాంటి తప్పులు గుర్తించబడలేదు.',
    noSessionYet: 'ఇంకా సెషన్ విశ్లేషించబడలేదు',
    kpiOverall: 'మొత్తం స్కోర్',
    kpiPitch: 'శృతి ఖచ్చితత్వం',
    kpiRaaga: 'రాగ నిబద్ధత',
    kpiRhythm: 'లయ స్థిరత్వం',
    kpiAesthetic: 'సౌందర్య స్కోర్ (0–1)',
    kpiLatency: 'సగటు ఆలస్యం',
    swaraDeviationTitle: 'స్వర శృతి వ్యత్యాసం (సెంట్స్ vs. 0¢ లక్ష్యం)',
    swaraAxisHint: 'తక్కువ (−¢) · లక్ష్యం (0¢) · ఎక్కువ (+¢)',
    phraseAccuracyTitle: 'వాక్యాల వారీగా శృతి ఖచ్చితత్వం (%)',
    techniqueDistTitle: 'గాత్ర శైలి విభజన',
    dominantLabel: 'ప్రధానం',
    mistakesTableTitle: 'గుర్తించిన తప్పులు & సలహాలు',
    noMistakesRecorded: 'ఈ సెషన్‌లో ఎలాంటి తప్పులు నమోదు కాలేదు.',
    colTime: 'సమయం',
    colCategory: 'విభాగం',
    colPhrase: 'పాదం / స్వరం',
    colDeviation: 'వ్యత్యాసం',
    colTip: 'సరిచేసే సలహా',
    exportJson: 'JSON డౌన్‌లోడ్',
    printReport: 'రిపోర్ట్ ప్రింట్',
    deleteLabel: 'తొలగించు',
    confirmDelete: 'తొలగించడాన్ని నిర్ధారించండి',
    cancelLabel: 'రద్దు',
    searchPlaceholder: 'పాట లేదా రాగం వెతకండి...',
    filterMic: 'మైక్',
    filterDemo: 'డెమో',
    savedAiSummary: 'సేవ్ చేసిన AI కోచింగ్ సారాంశం',
    priorityFocusLabel: 'ముఖ్య దృష్టి',
    refSongLabel: 'రిఫరెన్స్ పాట',
    userSingingLabel: 'మీ గాత్రం',
    mistakeZoneLabel: 'తప్పు ప్రాంతం (>45¢ / రాగం వెలుపల)',
    unitNotes: 'స్వరాలు / నోట్స్',
    unitHz: 'ఫ్రీక్వెన్సీ (Hz)',
    hoverHint: 'ఖచ్చితమైన ఫ్రీక్వెన్సీ పోలిక చూడటానికి గ్రాఫ్‌పై మౌస్ ఉంచండి.',
    summaryWord: 'సారాంశం',
    raagaGuidance: 'రాగ మార్గదర్శకం',
    rhythmTempoLabel: 'లయ & వేగం',
    breathTechniqueLabel: 'శ్వాస & టెక్నిక్',
    latencyFixLabel: 'ఆలస్యం తగ్గించే చిట్కా',
    targetedDrillsLabel: 'ప్రత్యేక సాధన అభ్యాసాలు',
    goalLabel: 'లక్ష్యం',
    detectedTechLabel: 'గుర్తించిన శైలి',
    dspLatencyLabel: 'DSP ప్రాసెసింగ్ సమయం',
    audioLatencyLabel: 'ఆడియో ఆలస్యం',
    currentSwaraLabel: 'ప్రస్తుత స్వరం',
    pitchErrorLabel: 'శృతి లోపం',
    issuesFoundText: (c) => `రాగం, లయ, వేగం, ఆలస్యంలో ${c} తప్పులు గుర్తించబడ్డాయి`,
    overallPulse: 'మొత్తం లయ వేగం',
    audioPath: 'ఆడియో మార్గం',
  },
  hi: {
    categories: {
      raaga: 'राग / सुर',
      rhythm: 'लय / ताल',
      tempo: 'गति (टेम्पो)',
      latency: 'विलंब (लेटेंसी)',
    },
    filterAll: 'सभी',
    severities: { major: 'प्रमुख', moderate: 'मध्यम', minor: 'हल्का' },
    majShort: 'प्र',
    modShort: 'म',
    minShort: 'ह',
    cleanLabel: 'सही',
    targetLabel: 'लक्ष्य',
    sungLabel: 'गाया गया',
    hearCorrection: 'सही सुर सुनें',
    viewFullReport: 'पूरी रिपोर्ट देखें',
    getAiCorrection: 'AI सुधार और अभ्यास पाएं',
    generatingCoaching: 'कोचिंग बन रही है...',
    speakCue: 'बोलकर सुनाएं',
    speaking: 'बोल रहा है...',
    mistakeLogTitle: '04. पहचानी गई गलतियों की सूची',
    aiCoachTitle: '05. AI गायन कोच और सुधार योजना',
    noMistakesInCat: 'इस श्रेणी में कोई गलती नहीं मिली।',
    noSessionYet: 'अभी कोई सत्र विश्लेषित नहीं हुआ',
    kpiOverall: 'कुल स्कोर',
    kpiPitch: 'सुर सटीकता',
    kpiRaaga: 'राग शुद्धता',
    kpiRhythm: 'लय स्थिरता',
    kpiAesthetic: 'सौंदर्य स्कोर (0–1)',
    kpiLatency: 'औसत विलंब',
    swaraDeviationTitle: 'स्वर विचलन (सेंट्स बनाम 0¢ लक्ष्य)',
    swaraAxisHint: 'नीचे (−¢) · लक्ष्य (0¢) · ऊपर (+¢)',
    phraseAccuracyTitle: 'प्रत्येक पंक्ति की सुर सटीकता (%)',
    techniqueDistTitle: 'गायन तकनीक वितरण',
    dominantLabel: 'प्रमुख',
    mistakesTableTitle: 'पहचानी गई गलतियाँ और सुझाव',
    noMistakesRecorded: 'इस सत्र में कोई गलती दर्ज नहीं हुई।',
    colTime: 'समय',
    colCategory: 'श्रेणी',
    colPhrase: 'शब्द / स्वर',
    colDeviation: 'विचलन',
    colTip: 'सुधार सुझाव',
    exportJson: 'JSON निर्यात करें',
    printReport: 'रिपोर्ट प्रिंट करें',
    deleteLabel: 'हटाएं',
    confirmDelete: 'हटाने की पुष्टि करें',
    cancelLabel: 'रद्द करें',
    searchPlaceholder: 'गीत या राग खोजें...',
    filterMic: 'माइक',
    filterDemo: 'डेमो',
    savedAiSummary: 'सहेजा गया AI कोचिंग सारांश',
    priorityFocusLabel: 'मुख्य फोकस',
    refSongLabel: 'रेफरेंस गीत',
    userSingingLabel: 'आपका गायन',
    mistakeZoneLabel: 'गलती क्षेत्र (>45¢ / राग से बाहर)',
    unitNotes: 'स्वर / नोट्स',
    unitHz: 'आवृत्ति (Hz)',
    hoverHint: 'सटीक आवृत्ति तुलना देखने के लिए ग्राफ पर कर्सर ले जाएं।',
    summaryWord: 'सारांश',
    raagaGuidance: 'राग मार्गदर्शन',
    rhythmTempoLabel: 'लय और गति',
    breathTechniqueLabel: 'श्वास और तकनीक',
    latencyFixLabel: 'विलंब सुधार',
    targetedDrillsLabel: 'विशेष अभ्यास ड्रिल',
    goalLabel: 'लक्ष्य',
    detectedTechLabel: 'पहचानी गई तकनीक',
    dspLatencyLabel: 'DSP फ्रेम समय',
    audioLatencyLabel: 'ऑडियो विलंब',
    currentSwaraLabel: 'वर्तमान स्वर',
    pitchErrorLabel: 'सुर त्रुटि',
    issuesFoundText: (c) => `राग, लय, गति और विलंब में ${c} त्रुटियाँ मिलीं`,
    overallPulse: 'कुल ताल गति',
    audioPath: 'ऑडियो पथ',
  },
  ta: {
    categories: {
      raaga: 'ராகம் / சுருதி',
      rhythm: 'தாளம் / லயம்',
      tempo: 'வேகம் (டெம்போ)',
      latency: 'தாமதம் (லேட்டன்சி)',
    },
    filterAll: 'அனைத்தும்',
    severities: { major: 'முக்கிய', moderate: 'நடுத்தர', minor: 'சிறிய' },
    majShort: 'மு',
    modShort: 'ந',
    minShort: 'சி',
    cleanLabel: 'சரியாக உள்ளது',
    targetLabel: 'இலக்கு',
    sungLabel: 'பாடியது',
    hearCorrection: 'சரியான சுருதி கேள்',
    viewFullReport: 'முழு அறிக்கை',
    getAiCorrection: 'AI திருத்தம் & பயிற்சி பெறு',
    generatingCoaching: 'உருவாக்கப்படுகிறது...',
    speakCue: 'ஒலியாகக் கேள்',
    speaking: 'பேசுகிறது...',
    mistakeLogTitle: '04. கண்டறியப்பட்ட தவறுகள்',
    aiCoachTitle: '05. AI குரல் பயிற்சியாளர்',
    noMistakesInCat: 'இந்தப் பிரிவில் தவறுகள் இல்லை.',
    noSessionYet: 'இன்னும் பகுப்பாய்வு செய்யப்படவில்லை',
    kpiOverall: 'மொத்த மதிப்பெண்',
    kpiPitch: 'சுருதி துல்லியம்',
    kpiRaaga: 'ராக இணக்கம்',
    kpiRhythm: 'தாள நிலைத்தன்மை',
    kpiAesthetic: 'இசை நயம் (0–1)',
    kpiLatency: 'சராசரி தாமதம்',
    swaraDeviationTitle: 'ஸ்வர சுருதி விலகல் (சென்ட்ஸ் vs. 0¢)',
    swaraAxisHint: 'தாழ்வு (−¢) · இலக்கு (0¢) · உயர்வு (+¢)',
    phraseAccuracyTitle: 'வரி வாரியான சுருதி துல்லியம் (%)',
    techniqueDistTitle: 'குரல் நுட்பப் பகிர்வு',
    dominantLabel: 'முதன்மை',
    mistakesTableTitle: 'தவறுகள் & திருத்தக் குறிப்புகள்',
    noMistakesRecorded: 'எந்தத் தவறும் பதிவாகவில்லை.',
    colTime: 'நேரம்',
    colCategory: 'பிரிவு',
    colPhrase: 'சொல் / ஸ்வரம்',
    colDeviation: 'விலகல்',
    colTip: 'திருத்தக் குறிப்பு',
    exportJson: 'JSON பதிவிறக்கம்',
    printReport: 'அச்சிடு',
    deleteLabel: 'நீக்கு',
    confirmDelete: 'நீக்க உறுதிசெய்',
    cancelLabel: 'ரத்து',
    searchPlaceholder: 'பாடல் அல்லது ராகம் தேடுக...',
    filterMic: 'மைக்',
    filterDemo: 'டெமோ',
    savedAiSummary: 'சேமிக்கப்பட்ட AI பயிற்சி சுருக்கம்',
    priorityFocusLabel: 'முதன்மை கவனம்',
    refSongLabel: 'மூலப் பாடல்',
    userSingingLabel: 'உங்கள் குரல்',
    mistakeZoneLabel: 'தவறு பகுதி (>45¢ / ராகம் விலகல்)',
    unitNotes: 'ஸ்வரங்கள்',
    unitHz: 'அதிர்வெண் (Hz)',
    hoverHint: 'துல்லியமான அதிர்வெண்ணைப் பார்க்க வரைபடத்தில் சுட்டியை நகர்த்தவும்.',
    summaryWord: 'சுருக்கம்',
    raagaGuidance: 'ராக வழிகாட்டல்',
    rhythmTempoLabel: 'தாளம் & வேகம்',
    breathTechniqueLabel: 'மூச்சு & நுட்பம்',
    latencyFixLabel: 'தாமதம் குறைக்க',
    targetedDrillsLabel: 'பயிற்சிகள்',
    goalLabel: 'இலக்கு',
    detectedTechLabel: 'குரல் நுட்பம்',
    dspLatencyLabel: 'DSP நேரம்',
    audioLatencyLabel: 'ஆடியோ தாமதம்',
    currentSwaraLabel: 'தற்போதைய ஸ்வரம்',
    pitchErrorLabel: 'சுருதி பிழை',
    issuesFoundText: (c) => `ராகம், தாளம், வேகம், தாமதத்தில் ${c} தவறுகள் கண்டறியப்பட்டன`,
    overallPulse: 'மொத்த தாள வேகம்',
    audioPath: 'ஆடியோ பாதை',
  },
  kn: {
    categories: {
      raaga: 'ರಾಗ / ಶ್ರುತಿ',
      rhythm: 'ಲಯ / ತಾಳ',
      tempo: 'ವೇಗ (ಟೆಂಪೋ)',
      latency: 'ವಿಳಂಬ (ಲೇಟೆನ್ಸಿ)',
    },
    filterAll: 'ಎಲ್ಲಾ',
    severities: { major: 'ಪ್ರಮುಖ', moderate: 'ಮಧ್ಯಮ', minor: 'ಸಣ್ಣ' },
    majShort: 'ಪ್ರ',
    modShort: 'ಮ',
    minShort: 'ಸ',
    cleanLabel: 'ಸರಿಯಾಗಿದೆ',
    targetLabel: 'ಗುರಿ',
    sungLabel: 'ಹಾಡಿದ್ದು',
    hearCorrection: 'ಸರಿಯಾದ ಸ್ವರ ಕೇಳಿ',
    viewFullReport: 'ಪೂರ್ಣ ವರದಿ',
    getAiCorrection: 'AI ಸಲಹೆ & ಅಭ್ಯಾಸ ಪಡೆಯಿರಿ',
    generatingCoaching: 'ಸಿದ್ಧವಾಗುತ್ತಿದೆ...',
    speakCue: 'ಧ್ವನಿ ಸಲಹೆ ಕೇಳಿ',
    speaking: 'ಹೇಳುತ್ತಿದೆ...',
    mistakeLogTitle: '04. ಪತ್ತೆಯಾದ ತಪ್ಪುಗಳು',
    aiCoachTitle: '05. AI ಗಾಯನ ತರಬೇತುದಾರ',
    noMistakesInCat: 'ಈ ವಿಭಾಗದಲ್ಲಿ ತಪ್ಪುಗಳಿಲ್ಲ.',
    noSessionYet: 'ಇನ್ನೂ ವಿಶ್ಲೇಷಣೆಯಾಗಿಲ್ಲ',
    kpiOverall: 'ಒಟ್ಟು ಅಂಕ',
    kpiPitch: 'ಶ್ರುತಿ ನಿಖರತೆ',
    kpiRaaga: 'ರಾಗ ಶುದ್ಧತೆ',
    kpiRhythm: 'ಲಯ ಸ್ಥಿರತೆ',
    kpiAesthetic: 'ಸೌಂದರ್ಯ ಅಂಕ (0–1)',
    kpiLatency: 'ಸರಾಸರಿ ವಿಳಂಬ',
    swaraDeviationTitle: 'ಸ್ವರ ಶ್ರುತಿ ವ್ಯತ್ಯಾಸ (ಸೆಂಟ್ಸ್ vs. 0¢)',
    swaraAxisHint: 'ಕಡಿಮೆ (−¢) · ಗುರಿ (0¢) · ಹೆಚ್ಚು (+¢)',
    phraseAccuracyTitle: 'ಸಾಲಿನ ಶ್ರುತಿ ನಿಖರತೆ (%)',
    techniqueDistTitle: 'ಗಾಯನ ಶೈಲಿ ಹಂಚಿಕೆ',
    dominantLabel: 'ಪ್ರಮುಖ',
    mistakesTableTitle: 'ಪತ್ತೆಯಾದ ತಪ್ಪುಗಳು & ಸಲಹೆಗಳು',
    noMistakesRecorded: 'ಯಾವುದೇ ತಪ್ಪು ದಾಖಲಾಗಿಲ್ಲ.',
    colTime: 'ಸಮಯ',
    colCategory: 'ವಿಭಾಗ',
    colPhrase: 'ಪದ / ಸ್ವರ',
    colDeviation: 'ವ್ಯತ್ಯಾಸ',
    colTip: 'ಸರಿಪಡಿಸುವ ಸಲಹೆ',
    exportJson: 'JSON ರಫ್ತು',
    printReport: 'ಮುದ್ರಿಸಿ',
    deleteLabel: 'ಅಳಿಸಿ',
    confirmDelete: 'ಅಳಿಸಲು ದೃಢೀಕರಿಸಿ',
    cancelLabel: 'ರದ್ದು',
    searchPlaceholder: 'ಹಾಡು ಅಥವಾ ರಾಗ ಹುಡುಕಿ...',
    filterMic: 'ಮೈಕ್',
    filterDemo: 'ಡೆಮೊ',
    savedAiSummary: 'ಉಳಿಸಿದ AI ಸಲಹೆ ಸಾರಾಂಶ',
    priorityFocusLabel: 'ಮುಖ್ಯ ಗಮನ',
    refSongLabel: 'ರೆಫರೆನ್ಸ್ ಹಾಡು',
    userSingingLabel: 'ನಿಮ್ಮ ಧ್ವನಿ',
    mistakeZoneLabel: 'ತಪ್ಪು ವಲಯ (>45¢ / ರಾಗದ ಹೊರಗೆ)',
    unitNotes: 'ಸ್ವರಗಳು',
    unitHz: 'ಆವರ್ತನ (Hz)',
    hoverHint: 'ನಿಖರ ಆವರ್ತನ ನೋಡಲು ಗ್ರಾಫ್ ಮೇಲೆ ಮೌಸ್ ಇರಿಸಿ.',
    summaryWord: 'ಸಾರಾಂಶ',
    raagaGuidance: 'ರಾಗ ಮಾರ್ಗದರ್ಶನ',
    rhythmTempoLabel: 'ಲಯ & ವೇಗ',
    breathTechniqueLabel: 'ಉಸಿರು & ತಂತ್ರ',
    latencyFixLabel: 'ವಿಳಂಬ ಪರಿಹಾರ',
    targetedDrillsLabel: 'ಅಭ್ಯಾಸಗಳು',
    goalLabel: 'ಗುರಿ',
    detectedTechLabel: 'ಗಾಯನ ಶೈಲಿ',
    dspLatencyLabel: 'DSP ಸಮಯ',
    audioLatencyLabel: 'ಆಡಿಯೋ ವಿಳಂಬ',
    currentSwaraLabel: 'ಪ್ರಸ್ತುತ ಸ್ವರ',
    pitchErrorLabel: 'ಶ್ರುತಿ ದೋಷ',
    issuesFoundText: (c) => `ರಾಗ, ಲಯ, ವೇಗ, ವಿಳಂಬದಲ್ಲಿ ${c} ತಪ್ಪುಗಳು ಕಂಡುಬಂದಿವೆ`,
    overallPulse: 'ಒಟ್ಟು ಲಯ',
    audioPath: 'ಆಡಿಯೋ ಮಾರ್ಗ',
  },
  ml: {
    categories: {
      raaga: 'രാഗം / ശ്രുതി',
      rhythm: 'താളം / ലയം',
      tempo: 'വേഗത (ടെമ്പോ)',
      latency: 'താമസം (ലേറ്റൻസി)',
    },
    filterAll: 'എല്ലാം',
    severities: { major: 'പ്രധാനം', moderate: 'മിതമായത്', minor: 'ചെറുത്' },
    majShort: 'പ്ര',
    modShort: 'മി',
    minShort: 'ചെ',
    cleanLabel: 'ശരിയാണ്',
    targetLabel: 'ലക്ഷ്യം',
    sungLabel: 'പാടിയത്',
    hearCorrection: 'ശരിയായ ശ്രുതി കേൾക്കൂ',
    viewFullReport: 'മുഴുവൻ റിപ്പോർട്ട്',
    getAiCorrection: 'AI നിർദ്ദേശങ്ങളും പരിശീലനവും',
    generatingCoaching: 'തയ്യാറാക്കുന്നു...',
    speakCue: 'കേൾക്കൂ',
    speaking: 'പറയുന്നു...',
    mistakeLogTitle: '04. കണ്ടെത്തിയ തെറ്റുകൾ',
    aiCoachTitle: '05. AI സംഗീത പരിശീലകൻ',
    noMistakesInCat: 'ഈ വിഭാഗത്തിൽ തെറ്റുകൾ ഇല്ല.',
    noSessionYet: 'വിശകലനം ചെയ്തിട്ടില്ല',
    kpiOverall: 'മൊത്തം സ്കോർ',
    kpiPitch: 'ശ്രുതി കൃത്യത',
    kpiRaaga: 'രാഗ നിഷ്ഠ',
    kpiRhythm: 'താള സ്ഥിരത',
    kpiAesthetic: 'സൗന്ദര്യ സ്കോർ (0–1)',
    kpiLatency: 'ശരാശരി താമസം',
    swaraDeviationTitle: 'സ്വര വ്യതിയാനം (സെന്റ്സ് vs. 0¢)',
    swaraAxisHint: 'താഴ്ന്നത് (−¢) · ലക്ഷ്യം (0¢) · ഉയർന്നത് (+¢)',
    phraseAccuracyTitle: 'വരികളുടെ ശ്രുതി കൃത്യത (%)',
    techniqueDistTitle: 'ആലാപന ശൈലി വിതരണം',
    dominantLabel: 'പ്രധാനം',
    mistakesTableTitle: 'തെറ്റുകളും തിരുത്തൽ നിർദ്ദേശങ്ങളും',
    noMistakesRecorded: 'തെറ്റുകൾ രേഖപ്പെടുത്തിയിട്ടില്ല.',
    colTime: 'സമയം',
    colCategory: 'വിഭാഗം',
    colPhrase: 'വാക്ക് / സ്വരം',
    colDeviation: 'വ്യതിയാനം',
    colTip: 'തിരുത്തൽ നിർദ്ദേശം',
    exportJson: 'JSON എക്സ്പോർട്ട്',
    printReport: 'പ്രിന്റ്',
    deleteLabel: 'നീക്കം ചെയ്യുക',
    confirmDelete: 'ഉറപ്പാക്കുക',
    cancelLabel: 'റദ്ദാക്കുക',
    searchPlaceholder: 'പാട്ട് അല്ലെങ്കിൽ രാഗം തിരയുക...',
    filterMic: 'മൈക്ക്',
    filterDemo: 'ഡെമോ',
    savedAiSummary: 'സേവ് ചെയ്ത AI സംഗ്രഹം',
    priorityFocusLabel: 'പ്രധാന ശ്രദ്ധ',
    refSongLabel: 'റഫറൻസ് പാട്ട്',
    userSingingLabel: 'നിങ്ങളുടെ ശബ്ദം',
    mistakeZoneLabel: 'തെറ്റ് മേഖല (>45¢ / രാഗം പുറത്ത്)',
    unitNotes: 'സ്വരങ്ങൾ',
    unitHz: 'ആവൃത്തി (Hz)',
    hoverHint: 'കൃത്യമായ ഫ്രീക്വൻസി കാണാൻ ഗ്രാഫിൽ മൗസ് വയ്ക്കുക.',
    summaryWord: 'സംഗ്രഹം',
    raagaGuidance: 'രാഗ മാർഗ്ഗനിർദ്ദേശം',
    rhythmTempoLabel: 'താളവും വേഗതയും',
    breathTechniqueLabel: 'ശ്വാസവും ശൈലിയും',
    latencyFixLabel: 'താമസം കുറയ്ക്കാൻ',
    targetedDrillsLabel: 'പരിശീലനങ്ങൾ',
    goalLabel: 'ലക്ഷ്യം',
    detectedTechLabel: 'കണ്ടെത്തിയ ശൈലി',
    dspLatencyLabel: 'DSP സമയം',
    audioLatencyLabel: 'ഓഡിയോ താമസം',
    currentSwaraLabel: 'ഇപ്പോഴത്തെ സ്വരം',
    pitchErrorLabel: 'ശ്രുതി പിശക്',
    issuesFoundText: (c) => `രാഗം, താളം, വേഗത, താമസം എന്നിവയിൽ ${c} തെറ്റുകൾ കണ്ടെത്തി`,
    overallPulse: 'മൊത്തം താളവേഗം',
    audioPath: 'ഓഡിയോ പാത',
  },
  es: {
    categories: {
      raaga: 'Raga / Afinación',
      rhythm: 'Ritmo',
      tempo: 'Tempo',
      latency: 'Latencia',
    },
    filterAll: 'Todos',
    severities: { major: 'grave', moderate: 'moderado', minor: 'leve' },
    majShort: 'gr',
    modShort: 'mod',
    minShort: 'lev',
    cleanLabel: 'Limpio',
    targetLabel: 'Objetivo',
    sungLabel: 'cantado',
    hearCorrection: 'Escuchar corrección',
    viewFullReport: 'Ver informe',
    getAiCorrection: 'Obtener corrección IA',
    generatingCoaching: 'Generando...',
    speakCue: 'Escuchar guía',
    speaking: 'Hablando...',
    mistakeLogTitle: '04. Registro de errores detectados',
    aiCoachTitle: '05. Coach Vocal IA y plan correctivo',
    noMistakesInCat: 'No hay errores en esta categoría.',
    noSessionYet: 'Aún no hay sesión analizada',
    kpiOverall: 'Puntuación global',
    kpiPitch: 'Afinación',
    kpiRaaga: 'Adherencia al raga',
    kpiRhythm: 'Estabilidad rítmica',
    kpiAesthetic: 'Estética (0–1)',
    kpiLatency: 'Latencia media',
    swaraDeviationTitle: 'Desviación por swara (cents vs. 0¢)',
    swaraAxisHint: 'Bajo (−¢) · Objetivo (0¢) · Alto (+¢)',
    phraseAccuracyTitle: 'Precisión por frase (%)',
    techniqueDistTitle: 'Distribución de técnicas',
    dominantLabel: 'dominante',
    mistakesTableTitle: 'Errores detectados y correcciones',
    noMistakesRecorded: 'No se registraron errores en esta sesión.',
    colTime: 'Tiempo',
    colCategory: 'Categoría',
    colPhrase: 'Frase',
    colDeviation: 'Desviación',
    colTip: 'Consejo correctivo',
    exportJson: 'Exportar JSON',
    printReport: 'Imprimir',
    deleteLabel: 'Eliminar',
    confirmDelete: 'Confirmar',
    cancelLabel: 'Cancelar',
    searchPlaceholder: 'Buscar canción o raga...',
    filterMic: 'Mic',
    filterDemo: 'Demo',
    savedAiSummary: 'Resumen IA guardado',
    priorityFocusLabel: 'Prioridad',
    refSongLabel: 'Canción de referencia',
    userSingingLabel: 'Tu voz',
    mistakeZoneLabel: 'Zona de error (>45¢ / fuera de raga)',
    unitNotes: 'Notas / Swaras',
    unitHz: 'Frecuencia (Hz)',
    hoverHint: 'Pasa el cursor sobre el gráfico para comparar frecuencias.',
    summaryWord: 'Resumen',
    raagaGuidance: 'Guía de raga',
    rhythmTempoLabel: 'Ritmo y tempo',
    breathTechniqueLabel: 'Respiración y técnica',
    latencyFixLabel: 'Latencia',
    targetedDrillsLabel: 'Ejercicios sugeridos',
    goalLabel: 'Meta',
    detectedTechLabel: 'Técnica detectada',
    dspLatencyLabel: 'Latencia DSP',
    audioLatencyLabel: 'Latencia de audio',
    currentSwaraLabel: 'Swara actual',
    pitchErrorLabel: 'Error de tono',
    issuesFoundText: (c) => `${c} errores encontrados en raga, ritmo, tempo y latencia`,
    overallPulse: 'Pulso general',
    audioPath: 'Ruta de audio',
  },
  fr: {
    categories: {
      raaga: 'Râga / Justesse',
      rhythm: 'Rythme',
      tempo: 'Tempo',
      latency: 'Latence',
    },
    filterAll: 'Tous',
    severities: { major: 'majeur', moderate: 'modéré', minor: 'mineur' },
    majShort: 'maj',
    modShort: 'mod',
    minShort: 'min',
    cleanLabel: 'Propre',
    targetLabel: 'Cible',
    sungLabel: 'chanté',
    hearCorrection: 'Écouter la correction',
    viewFullReport: 'Voir le rapport',
    getAiCorrection: 'Obtenir conseils IA',
    generatingCoaching: 'Génération...',
    speakCue: 'Écouter',
    speaking: 'Lecture...',
    mistakeLogTitle: '04. Erreurs détectées',
    aiCoachTitle: '05. Coach vocal IA & plan correctif',
    noMistakesInCat: 'Aucune erreur dans cette catégorie.',
    noSessionYet: 'Aucune session analysée',
    kpiOverall: 'Score global',
    kpiPitch: 'Justesse',
    kpiRaaga: 'Respect du râga',
    kpiRhythm: 'Stabilité rythmique',
    kpiAesthetic: 'Esthétique (0–1)',
    kpiLatency: 'Latence moy.',
    swaraDeviationTitle: 'Écart par swara (cents vs. 0¢)',
    swaraAxisHint: 'Bas (−¢) · Cible (0¢) · Haut (+¢)',
    phraseAccuracyTitle: 'Précision par phrase (%)',
    techniqueDistTitle: 'Répartition des techniques',
    dominantLabel: 'dominante',
    mistakesTableTitle: 'Erreurs détectées & corrections',
    noMistakesRecorded: 'Aucune erreur enregistrée.',
    colTime: 'Temps',
    colCategory: 'Catégorie',
    colPhrase: 'Phrase',
    colDeviation: 'Écart',
    colTip: 'Conseil correctif',
    exportJson: 'Exporter JSON',
    printReport: 'Imprimer',
    deleteLabel: 'Supprimer',
    confirmDelete: 'Confirmer',
    cancelLabel: 'Annuler',
    searchPlaceholder: 'Rechercher un chant ou râga...',
    filterMic: 'Micro',
    filterDemo: 'Démo',
    savedAiSummary: 'Résumé IA enregistré',
    priorityFocusLabel: 'Priorité',
    refSongLabel: 'Chanson de référence',
    userSingingLabel: 'Votre voix',
    mistakeZoneLabel: 'Zone d’erreur (>45¢ / hors râga)',
    unitNotes: 'Notes / Swaras',
    unitHz: 'Fréquence (Hz)',
    hoverHint: 'Survolez le graphique pour comparer les fréquences.',
    summaryWord: 'Résumé',
    raagaGuidance: 'Conseils râga',
    rhythmTempoLabel: 'Rythme & tempo',
    breathTechniqueLabel: 'Respiration & technique',
    latencyFixLabel: 'Latence',
    targetedDrillsLabel: 'Exercices ciblés',
    goalLabel: 'Objectif',
    detectedTechLabel: 'Technique détectée',
    dspLatencyLabel: 'Latence DSP',
    audioLatencyLabel: 'Latence audio',
    currentSwaraLabel: 'Swara actuel',
    pitchErrorLabel: 'Erreur de ton',
    issuesFoundText: (c) => `${c} erreurs trouvées (râga, rythme, tempo, latence)`,
    overallPulse: 'Tempo global',
    audioPath: 'Chemin audio',
  },
};

export function getMistakeUi(langCode: string): MistakeUiStrings {
  return {
    ...EN_UI,
    ...(MISTAKE_UI_MAP[langCode] ?? {}),
  };
}

/**
 * Localizes any VocalMistake's deviationText, correctionTip, and generic lyric labels
 * immediately into the user's selected native language (works for both live sessions and saved reports).
 */
export function localizeMistake(
  m: VocalMistake,
  langCode: string
): { lyric: string; deviationText: string; correctionTip: string } {
  if (!langCode || langCode === 'en') {
    return {
      lyric: m.lyric,
      deviationText: m.deviationText,
      correctionTip: m.correctionTip,
    };
  }

  const ui = getMistakeUi(langCode);
  let lyric = m.lyric;
  let deviationText = m.deviationText;
  let correctionTip = m.correctionTip;

  if (lyric === 'Overall pulse') lyric = ui.overallPulse;
  else if (lyric === 'Audio path') lyric = ui.audioPath;

  // --- 1. Deviation text localization ---
  const centsMatch = /^([+-]?\d+)¢\s+(sharp|flat)(\s*·\s*out of raaga)?$/i.exec(m.deviationText.trim());
  if (centsMatch) {
    const val = centsMatch[1];
    const isSharp = centsMatch[2].toLowerCase() === 'sharp';
    const out = Boolean(centsMatch[3]);
    const dirMap: Record<string, [string, string, string]> = {
      te: ['ఎక్కువ', 'తక్కువ', 'రాగం వెలుపల'],
      hi: ['ऊपर (तीव्र)', 'नीचे (मंद्र)', 'राग से बाहर'],
      ta: ['உயர்வு', 'தாழ்வு', 'ராகம் விலகல்'],
      kn: ['ಹೆಚ್ಚು', 'ಕಡಿಮೆ', 'ರಾಗದ ಹೊರಗೆ'],
      ml: ['ഉയർന്നത്', 'താഴ്ന്നത്', 'രാഗത്തിന് പുറത്ത്'],
      es: ['alto', 'bajo', 'fuera de raga'],
      fr: ['haut', 'bas', 'hors râga'],
    };
    const [sharpW, flatW, outW] = dirMap[langCode] ?? ['sharp', 'flat', 'out of raaga'];
    deviationText = `${val}¢ ${isSharp ? sharpW : flatW}${out ? ` · ${outW}` : ''}`;
  }

  const onsetMatch = /^([+-]?\d+)\s*ms\s+(late|early)$/i.exec(m.deviationText.trim());
  if (onsetMatch) {
    const ms = onsetMatch[1];
    const isLate = onsetMatch[2].toLowerCase() === 'late';
    const map: Record<string, [string, string]> = {
      te: ['ఆలస్యం', 'ముందుగా'],
      hi: ['देरी', 'जल्दी'],
      ta: ['தாமதம்', 'முன்னதாக'],
      kn: ['ತಡವಾಗಿದೆ', 'ಮುಂಚಿತವಾಗಿ'],
      ml: ['വൈകി', 'നേരത്തെ'],
      es: ['tarde', 'temprano'],
      fr: ['en retard', 'en avance'],
    };
    const [lateW, earlyW] = map[langCode] ?? ['late', 'early'];
    deviationText = `${ms} ms ${isLate ? lateW : earlyW}`;
  }

  if (/^Phrase missed$/i.test(m.deviationText.trim())) {
    const map: Record<string, string> = {
      te: 'వాక్యం మిస్ అయ్యింది',
      hi: 'पंक्ति छूट गई',
      ta: 'வரி தவறியது',
      kn: 'ಸಾಲು ತಪ್ಪಿದೆ',
      ml: 'വരി വിട്ടുപോയി',
      es: 'Frase omitida',
      fr: 'Phrase manquée',
    };
    deviationText = map[langCode] ?? m.deviationText;
  }

  const tempoMatch = /^([+-]?[\d.]+)\s*BPM\s*\((rushing|dragging)\)$/i.exec(m.deviationText.trim());
  if (tempoMatch) {
    const bpm = tempoMatch[1];
    const rushing = tempoMatch[2].toLowerCase() === 'rushing';
    const map: Record<string, [string, string]> = {
      te: ['వేగంగా వెళ్తోంది', 'నెమ్మదిగా వెళ్తోంది'],
      hi: ['तेज़ हो रहा है', 'धीमा हो रहा है'],
      ta: ['வேகமாகிறது', 'மெதுவாகிறது'],
      kn: ['ವೇಗವಾಗುತ್ತಿದೆ', 'ನಿಧಾನವಾಗುತ್ತಿದೆ'],
      ml: ['വേഗത കൂടുന്നു', 'വേഗത കുറയുന്നു'],
      es: ['acelerando', 'retrasando'],
      fr: ['accélère', 'ralentit'],
    };
    const [rushW, dragW] = map[langCode] ?? ['rushing', 'dragging'];
    deviationText = `${bpm} BPM (${rushing ? rushW : dragW})`;
  }

  const latMatch = /^\+(\d+)\s*ms\s*over target$/i.exec(m.deviationText.trim());
  if (latMatch) {
    const ms = latMatch[1];
    const map: Record<string, string> = {
      te: `లక్ష్యం కంటే +${ms} ms ఎక్కువ`,
      hi: `लक्ष्य से +${ms} ms अधिक`,
      ta: `இலக்கை விட +${ms} ms அதிகம்`,
      kn: `ಗುರಿಗಿಂತ +${ms} ms ಹೆಚ್ಚು`,
      ml: `ലക്ഷ്യത്തേക്കാൾ +${ms} ms കൂടുതൽ`,
      es: `+${ms} ms sobre el objetivo`,
      fr: `+${ms} ms au-dessus de la cible`,
    };
    deviationText = map[langCode] ?? m.deviationText;
  }

  // --- 2. Corrective tip localization ---
  const raagaStrict = /^Keep (.+?) strictly within (.+?) \((.+?)\); (raise|lower) pitch by (\d+) cents\.$/i.exec(
    m.correctionTip
  );
  if (raagaStrict) {
    const [, swara, raaga, phrase, dir, cents] = raagaStrict;
    const isRaise = dir.toLowerCase() === 'raise';
    const templates: Record<string, string> = {
      te: `${swara} స్వరాన్ని ${raaga} (${phrase}) లోనే ఉంచండి; శృతిని ${cents} సెంట్స్ ${isRaise ? 'పెంచండి' : 'తగ్గించండి'}.`,
      hi: `${swara} को ${raaga} (${phrase}) के भीतर ही रखें; सुर को ${cents} सेंट्स ${isRaise ? 'ऊपर उठाएं' : 'नीचे लाएं'}।`,
      ta: `${swara} ஸ்வரத்தை ${raaga} (${phrase}) உள்ளேயே வைத்திருங்கள்; சுருதியை ${cents} சென்ட்ஸ் ${isRaise ? 'உயர்த்துங்கள்' : 'தாழ்த்துங்கள்'}.`,
      kn: `${swara} ಸ್ವರವನ್ನು ${raaga} (${phrase}) ಒಳಗೆಯೇ ಇರಿಸಿ; ಶ್ರುತಿಯನ್ನು ${cents} ಸೆಂಟ್ಸ್ ${isRaise ? 'ಹೆಚ್ಚಿಸಿ' : 'ಕಡಿಮೆ ಮಾಡಿ'}.`,
      ml: `${swara} സ്വരത്തെ ${raaga} (${phrase}) പരിധിയിൽ നിർത്തുക; ശ്രുതി ${cents} സെന്റ്സ് ${isRaise ? 'ഉയർത്തുക' : 'താഴ്ത്തുക'}.`,
      es: `Mantén ${swara} dentro de ${raaga} (${phrase}); ${isRaise ? 'sube' : 'baja'} el tono ${cents} cents.`,
      fr: `Gardez ${swara} dans ${raaga} (${phrase}) ; ${isRaise ? 'montez' : 'baissez'} la note de ${cents} cents.`,
    };
    correctionTip = templates[langCode] ?? m.correctionTip;
  }

  const driftMatch = /^Support breath flow and (lift soft palate gently|relax jaw tension) to center (.+?) within ±20 cents\.$/i.exec(
    m.correctionTip
  );
  if (driftMatch) {
    const isFlat = driftMatch[1].toLowerCase().includes('lift');
    const swara = driftMatch[2];
    const templates: Record<string, string> = {
      te: `శ్వాసను స్థిరంగా ఉంచి ${isFlat ? 'గొంతు పైభాగాన్ని తేలికగా ఎత్తి' : 'దవడ ఒత్తిడిని తగ్గించి'} ${swara} ను ±20 సెంట్స్ లోపల నిలబెట్టండి.`,
      hi: `श्वास का प्रवाह संतुलित रखें और ${isFlat ? 'तालु को हल्का ऊपर उठाकर' : 'जबड़े का तनाव ढीला करके'} ${swara} को ±20 सेंट्स के भीतर केंद्रित करें।`,
      ta: `மூச்சை சீராக வைத்து ${isFlat ? 'மேல் வாயை மென்மையாக உயர்த்தி' : 'தாடை இறுக்கத்தைத் தளர்த்தி'} ${swara} ஐ ±20 சென்ட்ஸ் உள்ளே நிலைநிறுத்துங்கள்.`,
      kn: `ಉಸಿರನ್ನು ಸ್ಥಿರವಾಗಿಟ್ಟು ${isFlat ? 'ಮೇಲ್ದವಡೆಯನ್ನು ಮೆಲ್ಲಗೆ ಎತ್ತಿ' : 'ದವಡೆ ಒತ್ತಡ ಸಡಿಲಿಸಿ'} ${swara} ಅನ್ನು ±20 ಸೆಂಟ್ಸ್ ಒಳಗೆ ನಿಲ್ಲಿಸಿ.`,
      ml: `ശ്വാസം സ്ഥിരമാക്കി ${isFlat ? 'താലു പതുക്കെ ഉയർത്തി' : 'താടിയെല്ലിലെ പിരിമുറുക്കം കുറച്ച്'} ${swara} ±20 സെന്റ്സിനുള്ളിൽ നിലനിർത്തുക.`,
      es: `Apoya el aire y ${isFlat ? 'eleva el paladar blando' : 'relaja la mandíbula'} para centrar ${swara} en ±20 cents.`,
      fr: `Soutenez le souffle et ${isFlat ? 'levez le voile du palais' : 'détendez la mâchoire'} pour centrer ${swara} à ±20 cents.`,
    };
    correctionTip = templates[langCode] ?? m.correctionTip;
  }

  const rhythmLate = /^Anticipate the breath 1 beat before "(.+?)" so the consonant lands cleanly on the pulse\.$/i.exec(
    m.correctionTip
  );
  if (rhythmLate) {
    const word = rhythmLate[1];
    const templates: Record<string, string> = {
      te: `"${word}" పదానికి 1 బీట్ ముందే శ్వాస తీసుకుని, సరిగ్గా తాళం పైనే ప్రారంభించండి.`,
      hi: `"${word}" से 1 बीट पहले श्वास लें ताकि शुरुआत ठीक ताल पर हो।`,
      ta: `"${word}" வருவதற்கு 1 தாளம் முன்பே மூச்செடுத்து, சரியான தாளத்தில் தொடங்குங்கள்.`,
      kn: `"${word}" ಗೆ 1 ಬೀಟ್ ಮುಂಚೆ ಉಸಿರು ತೆಗೆದುಕೊಂಡು ಸರಿಯಾಗಿ ತಾಳದ ಮೇಲೆ ಪ್ರಾರಂಭಿಸಿ.`,
      ml: `"${word}" പാടുന്നതിന് 1 ബീറ്റ് മുൻപേ ശ്വാസമെടുത്ത് കൃത്യമായി താളത്തിൽ തുടങ്ങുക.`,
      es: `Anticipa la respiración 1 pulso antes de "${word}" para entrar a tiempo.`,
      fr: `Anticipez le souffle 1 temps avant « ${word} » pour entrer pile sur le temps.`,
    };
    correctionTip = templates[langCode] ?? m.correctionTip;
  }

  const rhythmEarly = /^Wait for the downbeat marker before attacking "(.+?)"\.$/i.exec(
    m.correctionTip
  );
  if (rhythmEarly) {
    const word = rhythmEarly[1];
    const templates: Record<string, string> = {
      te: `"${word}" ప్రారంభించే ముందు తాళం గుర్తు (డౌన్‌బీట్) వచ్చే వరకు వేచి ఉండండి.`,
      hi: `"${word}" शुरू करने से पहले पहली ताल (डाउनबीट) का इंतज़ार करें।`,
      ta: `"${word}" பாடும் முன் முதல் தாளம் (டவுன்பீட்) வரும் வரை காத்திருங்கள்.`,
      kn: `"${word}" ಪ್ರಾರಂಭಿಸುವ ಮೊದಲು ಮೊದಲ ತಾಳ ಬರುವವರೆಗೆ ಕಾಯಿರಿ.`,
      ml: `"${word}" തുടങ്ങുന്നതിന് മുൻപ് ആദ്യ താളം വരുന്നതുവരെ കാത്തിരിക്കുക.`,
      es: `Espera al primer pulso antes de atacar "${word}".`,
      fr: `Attendez le premier temps avant d’attaquer « ${word} ».`,
    };
    correctionTip = templates[langCode] ?? m.correctionTip;
  }

  const missedMatch = /^Follow the vocal guide on "(.+?)" and hold steady airflow across the note\.$/i.exec(
    m.correctionTip
  );
  if (missedMatch) {
    const word = missedMatch[1];
    const templates: Record<string, string> = {
      te: `"${word}" దగ్గర వోకల్ గైడ్‌ను అనుసరించి స్థిరమైన శ్వాసతో స్వరాన్ని నిలబెట్టండి.`,
      hi: `"${word}" पर वोकल गाइड का अनुसरण करें और श्वास को स्थिर रखें।`,
      ta: `"${word}" இடத்தில் குரல் வழிகாட்டியைப் பின்பற்றி சீரான மூச்சுடன் பாடுங்கள்.`,
      kn: `"${word}" ಹತ್ತಿರ ವೋಕಲ್ ಗೈಡ್ ಅನುಸರಿಸಿ ಸ್ಥಿರ ಉಸಿರಿನಿಂದ ಹಾಡಿ.`,
      ml: `"${word}" ൽ വോക്കൽ ഗൈഡ് പിന്തുടർന്ന് സ്ഥിരമായ ശ്വാസത്തോടെ പാടുക.`,
      es: `Sigue la guía vocal en "${word}" y mantén un flujo de aire constante.`,
      fr: `Suivez le guide vocal sur « ${word} » et gardez un souffle régulier.`,
    };
    correctionTip = templates[langCode] ?? m.correctionTip;
  }

  if (m.category === 'tempo') {
    const isRushing = m.correctionTip.toLowerCase().includes('subdivide');
    const templates: Record<string, [string, string]> = {
      te: [
        'నేపథ్య తాళాన్ని అనుసరించి, వాక్యం ముగింపులను సరిగ్గా బీట్‌పై లాక్ చేయండి.',
        'వాక్యాల మధ్య శ్వాసను కొంచెం తగ్గించి, తాళానికి అనుగుణంగా ముందుకు సాగండి.',
      ],
      hi: [
        'मन में आठवें सुर (एट्थ-नोट्स) की गिनती करें और पंक्तियों का अंत बीजीएम ताल से मिलाएं।',
        'श्वास का समय थोड़ा छोटा करें और बीट के साथ निरंतर आगे बढ़ें।',
      ],
      ta: [
        'பின்னணி தாளத்தைக் கவனித்து, வரி முடிவுகளைத் தாளத்தில் பொருத்துங்கள்.',
        'இடைவேளை மூச்சைக் குறைத்து, தாள வேகத்துடன் தொடர்ந்து பாடுங்கள்.',
      ],
      kn: [
        'ಹಿನ್ನೆಲೆ ತಾಳಕ್ಕೆ ತಕ್ಕಂತೆ ಸಾಲಿನ ಅಂತ್ಯಗಳನ್ನು ನಿಖರವಾಗಿ ಹೊಂದಿಸಿ.',
        'ಸಾಲುಗಳ ನಡುವಿನ ಉಸಿರನ್ನು ಸ್ವಲ್ಪ ಕಡಿಮೆ ಮಾಡಿ ತಾಳದೊಂದಿಗೆ ಮುಂದುವರಿಯಿರಿ.',
      ],
      ml: [
        'പശ്ചാത്തല താളത്തിനൊപ്പം വരികളുടെ അവസാനം കൃത്യമായി യോജിപ്പിക്കുക.',
        'ശ്വാസം എടുക്കുന്ന സമയം കുറച്ച് താളത്തോടൊപ്പം മുന്നേറുക.',
      ],
      es: [
        'Subdivide en corcheas en silencio y ajusta los finales de frase al pulso.',
        'Acorta ligeramente las respiraciones y mantén impulso hacia el pulso.',
      ],
      fr: [
        'Subdivisez les croches mentalement et calez vos fins de phrase sur le rythme.',
        'Raccourcissez légèrement les respirations et gardez l’élan vers le temps.',
      ],
    };
    if (templates[langCode]) {
      correctionTip = isRushing ? templates[langCode][0] : templates[langCode][1];
    }
  }

  if (m.category === 'latency') {
    const templates: Record<string, string> = {
      te: 'ఆలస్యాన్ని తగ్గించడానికి బ్లూటూత్‌కు బదులుగా వైర్డు హెడ్‌ఫోన్స్ వాడండి మరియు ఇతర భారీ ట్యాబ్‌లను మూసివేయండి.',
      hi: 'विलंब कम करने के लिए ब्लूटूथ की जगह वायर्ड हेडफोन का उपयोग करें और भारी टैब बंद करें।',
      ta: 'தாமதத்தைக் குறைக்க ப்ளூடூத்துக்குப் பதிலாக வயர் ஹெட்போன் பயன்படுத்துங்கள்; பிற டேப்களை மூடுங்கள்.',
      kn: 'ವಿಳಂಬ ಕಡಿಮೆ ಮಾಡಲು ಬ್ಲೂಟೂತ್ ಬದಲು ವೈರ್ಡ್ ಹೆಡ್‌ಫೋನ್ ಬಳಸಿ ಮತ್ತು ಭಾರೀ ಟ್ಯಾಬ್‌ಗಳನ್ನು ಮುಚ್ಚಿ.',
      ml: 'താമസം കുറയ്ക്കാൻ ബ്ലൂടൂത്തിന് പകരം വയർഡ് ഹെഡ്ഫോണുകൾ ഉപയോഗിച്ച് മറ്റ് ടാബുകൾ അടയ്ക്കുക.',
      es: 'Usa auriculares con cable en lugar de Bluetooth y cierra pestañas pesadas para reducir la latencia.',
      fr: 'Utilisez un casque filaire plutôt que Bluetooth et fermez les onglets lourds pour réduire la latence.',
    };
    correctionTip = templates[langCode] ?? m.correctionTip;
  }

  return { lyric, deviationText, correctionTip };
}
