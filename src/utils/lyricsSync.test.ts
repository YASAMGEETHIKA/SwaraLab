import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSyncedLyrics,
  formatTimestamp,
  normalizeTimedLines,
  parseLrcLyrics,
  parseTimestamp,
  shiftLyricLines,
} from './lyricsSync';
import { DEMO_SONGS } from '../data/demoSongs';

test('computeSyncedLyrics advances smoothly across lines and words during singing', () => {
  const song = DEMO_SONGS[0];
  const start = computeSyncedLyrics(song.lyrics, song.notes, 0.2, song.duration);
  assert.equal(start.activeIndex, 0);
  assert.equal(start.previousLine, null);
  assert.ok(start.nextLine !== null);
  assert.ok(start.lineProgress >= 0 && start.lineProgress < 0.25);

  const mid = computeSyncedLyrics(song.lyrics, song.notes, song.duration * 0.55, song.duration);
  assert.ok(mid.activeIndex >= 1, 'Expected active lyric index to advance past first line');
  assert.ok(mid.previousLine !== null, 'Expected previous line context for continuous reading');
  assert.ok(mid.activeWordIndex >= 0);

  const end = computeSyncedLyrics(song.lyrics, song.notes, song.duration, song.duration);
  assert.equal(end.activeIndex, song.lyrics.length - 1);
  assert.equal(end.lineProgress, 1);
  assert.equal(end.overallProgress, 1);
});

test('computeSyncedLyrics handles empty lyrics gracefully', () => {
  const state = computeSyncedLyrics([], [], 2, 10);
  assert.equal(state.activeIndex, -1);
  assert.equal(state.activeLine, null);
  assert.equal(state.words.length, 0);
  assert.equal(state.overallProgress, 0.2);
});

test('computeSyncedLyrics holds during instrumental intro and musical interludes', () => {
  const lyrics = [
    { time: 3.5, endTime: 6.5, text: 'First vocal phrase', swaras: 'Sa Re Ga' },
    { time: 8.5, endTime: 11.5, text: 'Second vocal phrase', swaras: 'Ma Pa Dha' },
  ];

  // During 3.5s instrumental intro
  const intro = computeSyncedLyrics(lyrics, [], 1.0, 12);
  assert.equal(intro.isIntro, true);
  assert.equal(intro.activeIndex, -1);
  assert.equal(intro.activeLine, null);
  assert.equal(intro.nextLine?.text, 'First vocal phrase');
  assert.equal(intro.introEndsInSec, 2.5);

  // Exact vocal entry
  const entry = computeSyncedLyrics(lyrics, [], 3.5, 12);
  assert.equal(entry.isIntro, false);
  assert.equal(entry.activeIndex, 0);
  assert.equal(entry.activeLine?.text, 'First vocal phrase');

  // 2.0s instrumental break between line 0 (ends 6.5) and line 1 (starts 8.5)
  const interlude = computeSyncedLyrics(lyrics, [], 7.2, 12);
  assert.equal(interlude.isInterlude, true);
  assert.equal(interlude.activeIndex, -1);
  assert.equal(interlude.activeLine, null);
  assert.equal(interlude.previousLine?.text, 'First vocal phrase');
  assert.equal(interlude.nextLine?.text, 'Second vocal phrase');
  assert.equal(interlude.interludeEndsInSec, 1.3);
});

test('formatTimestamp and parseTimestamp convert MM:SS.S accurately', () => {
  assert.equal(formatTimestamp(0), '0:00.0');
  assert.equal(formatTimestamp(14.5), '0:14.5');
  assert.equal(formatTimestamp(75.2), '1:15.2');
  assert.equal(parseTimestamp('0:14.5'), 14.5);
  assert.equal(parseTimestamp('1:15'), 75);
  assert.equal(parseTimestamp('23.4'), 23.4);
  assert.equal(parseTimestamp('bad'), null);
});

test('normalizeTimedLines preserves instrumental intro and interlude gaps while sorting & de-overlapping', () => {
  const out = normalizeTimedLines(
    [
      { startSec: 21.0, endSec: 24.5, text: 'Line 2 after break' },
      { startSec: 14.2, endSec: 17.8, text: 'Line 1 after intro' },
    ],
    40,
    'Auto-synced'
  );
  assert.equal(out.length, 2);
  assert.equal(out[0].time, 14.2);
  assert.equal(out[0].endTime, 17.8);
  assert.equal(out[1].time, 21.0);
  assert.equal(out[1].endTime, 24.5);

  const shifted = shiftLyricLines(out, -0.5, 40);
  assert.equal(shifted[0].time, 13.7);
  assert.equal(shifted[1].time, 20.5);
});

test('parseLrcLyrics extracts line-by-line synced timestamps skipping intro music', () => {
  const lrc = '[00:12.40] Pallavi line one\n[00:16.80] Pallavi line two\n[00:25.00] Charanam starts';
  const parsed = parseLrcLyrics(lrc, 35);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[0].time, 12.4);
  assert.equal(parsed[0].endTime, 16.8);
  assert.equal(parsed[2].time, 25.0);
  assert.equal(parsed[2].endTime, 35.0);
});
