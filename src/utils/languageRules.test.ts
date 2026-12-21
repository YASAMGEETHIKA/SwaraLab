import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveDisplayLyrics } from './languageRules';
import { SongTrack } from '../types/vocal';

const sampleSong: SongTrack = {
  id: 'lang-test',
  title: 'Test Song',
  artist: 'Tester',
  source: 'uploaded',
  raagaId: 'yaman',
  saMidi: 60,
  bpm: 90,
  duration: 10,
  keyLabel: 'C4',
  vocalStyle: 'Test',
  songLanguage: 'te',
  detectedLanguage: 'te',
  separationApplied: true,
  notes: [],
  lyrics: [{ time: 0, endTime: 10, text: 'తెలుగు పాట', swaras: 'Sa Ga' }],
  localizedLyrics: {
    te: [{ time: 0, endTime: 10, text: 'తెలుగు పాట', swaras: 'Sa Ga' }],
    en: [{ time: 0, endTime: 10, text: 'Telugu paata', swaras: 'Sa Ga' }],
  },
  lyricsInEnglish: [{ time: 0, endTime: 10, text: 'Telugu paata', swaras: 'Sa Ga' }],
};

test('resolveDisplayLyrics shows native language script when song matches native language', () => {
  const res = resolveDisplayLyrics(sampleSong, 'te');
  assert.equal(res.ruleApplied, 'native');
  assert.equal(res.displayLanguageCode, 'te');
  assert.equal(res.lines[0].text, 'తెలుగు పాట');
});

test('resolveDisplayLyrics displays phonetic English transliteration when song language differs from native language', () => {
  const res = resolveDisplayLyrics(sampleSong, 'hi');
  assert.equal(res.ruleApplied, 'english-fallback');
  assert.equal(res.displayLanguageCode, 'en');
  assert.equal(res.displayLanguageLabel, 'English (Pronunciation)');
  assert.equal(res.lines[0].text, 'Telugu paata');
});
