import { LyricLine, SongTrack } from '../types/vocal';
import { getLanguageName } from '../data/i18n';

export interface ResolvedLyricsResult {
  lines: LyricLine[];
  displayLanguageCode: string;
  displayLanguageLabel: string;
  ruleApplied: 'native' | 'english-fallback';
  reason: string;
}

/**
 * Resolves which lyric script to show for any song given the user's dashboard native language:
 * - If the song's language matches the user's selected native language -> show lyrics in native script.
 * - If the song is in any other language -> display phonetic English transliteration (same pronunciation, NOT translated).
 */
export function resolveDisplayLyrics(
  song: SongTrack,
  nativeLanguage: string
): ResolvedLyricsResult {
  const songLang =
    song.detectedLanguage ||
    (song.songLanguage && song.songLanguage !== 'auto' ? song.songLanguage : 'en');

  const isNativeSong = songLang === nativeLanguage;

  if (isNativeSong) {
    const localized = song.localizedLyrics?.[nativeLanguage];
    const lines = localized && localized.length > 0 ? localized : song.lyrics;
    const label = getLanguageName(nativeLanguage);
    return {
      lines,
      displayLanguageCode: nativeLanguage,
      displayLanguageLabel: label,
      ruleApplied: 'native',
      reason: `Native ${label} song — showing lyrics in ${label}`,
    };
  }

  // Non-native song -> display phonetic English transliteration (same pronunciation)
  const englishPronunciationLines =
    song.lyricsInEnglish && song.lyricsInEnglish.length > 0
      ? song.lyricsInEnglish
      : song.localizedLyrics?.['en'] && song.localizedLyrics['en'].length > 0
      ? song.localizedLyrics['en']
      : song.lyrics;

  return {
    lines: englishPronunciationLines,
    displayLanguageCode: 'en',
    displayLanguageLabel: 'English (Pronunciation)',
    ruleApplied: 'english-fallback',
    reason: `Non-native (${getLanguageName(songLang)}) song — showing same pronunciation in English letters`,
  };
}
