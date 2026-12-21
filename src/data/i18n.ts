export interface LanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ' },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español' },
  { code: 'fr', label: 'French', nativeLabel: 'Français' },
];

export interface UiStrings {
  navStudio: string;
  navLiveSing: string;
  navReports: string;
  navBenchmarks: string;
  uploadSong: string;
  nativeLanguageLabel: string;
  aiSearchPlaceholder: string;
  aiSearchButton: string;
  heroTitle: string;
  startSinging: string;
  reportsTitle: string;
  vocalGraphTitle: string;
  mistakeBreakdown: string;
  continuousLyricsTitle: string;
  songLanguageLabel: string;
  lyricsRuleHint: string;
}

const EN_STRINGS: UiStrings = {
  navStudio: 'Studio',
  navLiveSing: 'Live Sing',
  navReports: 'Reports',
  navBenchmarks: 'Benchmarks',
  uploadSong: 'Upload Song',
  nativeLanguageLabel: 'Dashboard Language',
  aiSearchPlaceholder: 'Ask AI for singing suggestions (e.g. "How do I fix flat Ga?")',
  aiSearchButton: 'Ask AI',
  heroTitle: 'Separate stems, track every swara, and sing in tune.',
  startSinging: 'Start Singing Session',
  reportsTitle: 'Song Performance Reports',
  vocalGraphTitle: 'Reference Song vs. User Singing Vocal Graph',
  mistakeBreakdown: 'Detected Mistakes Breakdown',
  continuousLyricsTitle: 'Continuous Lyrics Teleprompter',
  songLanguageLabel: 'Song Language',
  lyricsRuleHint: 'Native-language songs show native script; other languages display in English letters (same pronunciation, not translated).',
};

const TRANSLATIONS: Record<string, Partial<UiStrings>> = {
  en: EN_STRINGS,
  te: {
    navStudio: 'స్టూడియో',
    navLiveSing: 'లైవ్ సింగ్',
    navReports: 'రిపోర్టులు',
    navBenchmarks: 'బెంచ్‌మార్క్',
    uploadSong: 'పాట అప్‌లోడ్',
    nativeLanguageLabel: 'మాతృభాష',
    aiSearchPlaceholder: 'పాడటానికి AI సూచనలు అడగండి (ఉదా: "Ga స్వరాన్ని ఎలా సరిచేయాలి?")',
    aiSearchButton: 'AI అడగండి',
    heroTitle: 'స్టెమ్స్ వేరు చేయండి, ప్రతి స్వరాన్ని పట్టుకోండి, శృతిలో పాడండి.',
    startSinging: 'పాడటం ప్రారంభించండి',
    reportsTitle: 'పాటల పనితీరు రిపోర్టులు',
    vocalGraphTitle: 'రిఫరెన్స్ పాట vs. యూజర్ గాత్రం గ్రాఫ్',
    mistakeBreakdown: 'గుర్తించిన తప్పుల వివరాలు',
    continuousLyricsTitle: 'నిరంతర సాహిత్యం (లైవ్ లిరిక్స్)',
    songLanguageLabel: 'పాట భాష',
    lyricsRuleHint: 'మాతృభాష పాటలు తెలుగులో, ఇతర భాషల పాటలు అదే ఉచ్చారణతో ఇంగ్లీష్ అక్షరాలలో చూపుతాయి.',
  },
  hi: {
    navStudio: 'स्टूडियो',
    navLiveSing: 'लाइव सिंग',
    navReports: 'रिपोर्ट',
    navBenchmarks: 'बेंचमार्क',
    uploadSong: 'गीत अपलोड करें',
    nativeLanguageLabel: 'मातृभाषा',
    aiSearchPlaceholder: 'गायन सुझाव के लिए AI से पूछें (उदा: "सपाट गा को कैसे सुधारें?")',
    aiSearchButton: 'AI से पूछें',
    heroTitle: 'स्टेम्स अलग करें, हर स्वर ट्रैक करें, और सुर में गाएं।',
    startSinging: 'गायन सत्र शुरू करें',
    reportsTitle: 'गीत प्रदर्शन रिपोर्ट',
    vocalGraphTitle: 'रेफरेंस गीत बनाम उपयोगकर्ता गायन ग्राफ',
    mistakeBreakdown: 'पहचानी गई गलतियों का विवरण',
    continuousLyricsTitle: 'निरंतर बोल (लाइव लिरिक्स)',
    songLanguageLabel: 'गीत की भाषा',
    lyricsRuleHint: 'मातृभाषा के गीत अपनी लिपि में, अन्य भाषा के गीत उसी उच्चारण में अंग्रेज़ी अक्षरों में दिखते हैं।',
  },
  ta: {
    navStudio: 'ஸ்டுடியோ',
    navLiveSing: 'நேரடி பாடல்',
    navReports: 'அறிக்கைகள்',
    navBenchmarks: 'தரவரிசை',
    uploadSong: 'பாடல் பதிவேற்று',
    nativeLanguageLabel: 'தாய்மொழி',
    aiSearchPlaceholder: 'பாட AI ஆலோசனை கேளுங்கள் (எ.கா: "ஸ்வரம் பிசகுவதை எப்படி சரிசெய்வது?")',
    aiSearchButton: 'AI கேள்',
    heroTitle: 'இசையை பிரித்து, ஒவ்வொரு ஸ்வரத்தையும் துல்லியமாக பாடுங்கள்.',
    startSinging: 'பாடத் தொடங்கு',
    reportsTitle: 'பாடல் செயல்திறன் அறிக்கைகள்',
    vocalGraphTitle: 'மூலப் பாடல் vs. பயனர் குரல் வரைபடம்',
    mistakeBreakdown: 'கண்டறியப்பட்ட தவறுகள்',
    continuousLyricsTitle: 'தொடர் பாடல் வரிகள்',
    songLanguageLabel: 'பாடல் மொழி',
    lyricsRuleHint: 'தாய்மொழி பாடல்கள் தமிழிலும், பிற மொழி பாடல்கள் அதே உச்சரிப்பில் ஆங்கில எழுத்துக்களிலும் காட்டப்படும்.',
  },
  kn: {
    navStudio: 'ಸ್ಟುಡಿಯೋ',
    navLiveSing: 'ಲೈವ್ ಸಿಂಗ್',
    navReports: 'ವರದಿಗಳು',
    navBenchmarks: 'ಬೆಂಚ್‌ಮಾರ್ಕ್',
    uploadSong: 'ಹಾಡು ಅಪ್‌ಲೋಡ್',
    nativeLanguageLabel: 'ಮಾತೃಭಾಷೆ',
    aiSearchPlaceholder: 'ಹಾಡಲು AI ಸಲಹೆ ಕೇಳಿ (ಉದಾ: "ಸ್ವರ ತಪ್ಪನ್ನು ಸರಿಪಡಿಸುವುದು ಹೇಗೆ?")',
    aiSearchButton: 'AI ಕೇಳಿ',
    heroTitle: 'ಸ್ಟೆಮ್ಸ್ ಬೇರ್ಪಡಿಸಿ, ಪ್ರತಿ ಸ್ವರವನ್ನು ಗಮನಿಸಿ, ಶ್ರುತಿಯಲ್ಲಿ ಹಾಡಿ.',
    startSinging: 'ಹಾಡಲು ಪ್ರಾರಂಭಿಸಿ',
    reportsTitle: 'ಹಾಡು ಪ್ರದರ್ಶನ ವರದಿಗಳು',
    vocalGraphTitle: 'ರೆಫರೆನ್ಸ್ ಹಾಡು vs. ಬಳಕೆದಾರರ ಧ್ವನಿ ಗ್ರಾಫ್',
    mistakeBreakdown: 'ಪತ್ತೆಯಾದ ತಪ್ಪುಗಳ ವಿವರ',
    continuousLyricsTitle: 'ನಿರಂತರ ಸಾಹಿತ್ಯ',
    songLanguageLabel: 'ಹಾಡಿನ ಭಾಷೆ',
    lyricsRuleHint: 'ಮಾತೃಭಾಷೆ ಹಾಡುಗಳು ಕನ್ನಡದಲ್ಲಿ, ಇತರ ಭಾಷೆ ಹಾಡುಗಳು ಅದೇ ಉಚ್ಚಾರಣೆಯಲ್ಲಿ ಇಂಗ್ಲಿಷ್ ಅಕ್ಷರಗಳಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
  },
  ml: {
    navStudio: 'സ്റ്റുഡിയോ',
    navLiveSing: 'ലൈവ് സിംഗ്',
    navReports: 'റിപ്പോർട്ടുകൾ',
    navBenchmarks: 'ബെഞ്ച്മാർക്ക്',
    uploadSong: 'പാട്ട് അപ്‌ലോഡ്',
    nativeLanguageLabel: 'മാതൃഭാഷ',
    aiSearchPlaceholder: 'പാടാൻ AI നിർദ്ദേശങ്ങൾ ചോദിക്കൂ...',
    aiSearchButton: 'AI ചോദിക്കൂ',
    heroTitle: 'സംഗീതവും ശബ്ദവും വേർതിരിച്ച് കൃത്യമായി ശ്രുതിയിൽ പാടൂ.',
    startSinging: 'പാടിത്തുടങ്ങൂ',
    reportsTitle: 'പ്രകടന റിപ്പോർട്ടുകൾ',
    vocalGraphTitle: 'റഫറൻസ് പാട്ട് vs. ഉപയോക്താവിന്റെ ശബ്ദ ഗ്രാഫ്',
    mistakeBreakdown: 'കണ്ടെത്തിയ തെറ്റുകളുടെ വിശദാംശങ്ങൾ',
    continuousLyricsTitle: 'തുടർച്ചയായ വരികൾ',
    songLanguageLabel: 'പാട്ടിന്റെ ഭാഷ',
    lyricsRuleHint: 'മാതൃഭാഷാ ഗാനങ്ങൾ മലയാളത്തിലും മറ്റുള്ളവ അതേ ഉച്ചാരണത്തിൽ ഇംഗ്ലീഷ് അക്ഷരങ്ങളിലും കാണിക്കും.',
  },
  es: {
    navStudio: 'Estudio',
    navLiveSing: 'Cantar en vivo',
    navReports: 'Informes',
    navBenchmarks: 'Comparativas',
    uploadSong: 'Subir canción',
    nativeLanguageLabel: 'Idioma nativo',
    aiSearchPlaceholder: 'Pide consejos vocales a la IA (ej. "¿Cómo mejorar el vibrato?")',
    aiSearchButton: 'Preguntar IA',
    heroTitle: 'Separa pistas, sigue cada nota y canta afinado.',
    startSinging: 'Empezar sesión',
    reportsTitle: 'Informes de canto',
    vocalGraphTitle: 'Canción de referencia vs. Tu voz',
    mistakeBreakdown: 'Desglose de errores detectados',
    continuousLyricsTitle: 'Letras continuas',
    songLanguageLabel: 'Idioma de la canción',
    lyricsRuleHint: 'Las canciones en tu idioma se muestran nativas; otras con la misma pronunciación en letras inglesas.',
  },
  fr: {
    navStudio: 'Studio',
    navLiveSing: 'Chanter',
    navReports: 'Rapports',
    navBenchmarks: 'Comparatifs',
    uploadSong: 'Importer',
    nativeLanguageLabel: 'Langue maternelle',
    aiSearchPlaceholder: 'Demandez un conseil vocal à l’IA...',
    aiSearchButton: 'Demander',
    heroTitle: 'Séparez les pistes, suivez chaque note et chantez juste.',
    startSinging: 'Commencer',
    reportsTitle: 'Rapports de performance',
    vocalGraphTitle: 'Chanson de référence vs. Votre voix',
    mistakeBreakdown: 'Détail des erreurs détectées',
    continuousLyricsTitle: 'Paroles en continu',
    songLanguageLabel: 'Langue du morceau',
    lyricsRuleHint: 'Les chansons dans votre langue restent natives ; les autres gardent la même prononciation en lettres anglaises.',
  },
};

export function getUiStrings(langCode: string): UiStrings {
  return {
    ...EN_STRINGS,
    ...(TRANSLATIONS[langCode] ?? {}),
  };
}

export function getLanguageName(code: string): string {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code)?.label ?? 'English';
}
