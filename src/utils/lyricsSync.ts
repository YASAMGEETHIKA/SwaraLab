import { LyricLine, MelodyNote } from '../types/vocal';

export interface TimedTextLine {
  startSec: number;
  endSec: number;
  text: string;
  swaras?: string;
}

/**
 * Formats seconds as MM:SS.S (e.g. 0:08.4, 1:15.2).
 */
export function formatTimestamp(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const remStr = rem.toFixed(1).padStart(4, '0');
  return `${mins}:${remStr}`;
}

/**
 * Parses MM:SS.S, M:SS, or raw numeric seconds string into non-negative seconds.
 */
export function parseTimestamp(value: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const mmss = trimmed.match(/^(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/);
  if (mmss) {
    const mins = Number(mmss[1]);
    const secs = Number(mmss[2]);
    if (Number.isFinite(mins) && Number.isFinite(secs) && secs < 60) {
      return Number((mins * 60 + secs).toFixed(2));
    }
    return null;
  }
  const numeric = Number(trimmed);
  if (Number.isFinite(numeric) && numeric >= 0) {
    return Number(numeric.toFixed(2));
  }
  return null;
}

/**
 * Normalizes line-by-line timed lyrics into strictly ordered, non-overlapping LyricLine[]
 * while preserving genuine instrumental intros and interlude gaps.
 */
export function normalizeTimedLines(
  lines: TimedTextLine[],
  durationSec: number,
  defaultLabel: string
): LyricLine[] {
  const safeDuration = Math.max(1, Number.isFinite(durationSec) ? durationSec : 60);
  const valid = lines
    .filter((l) => l && typeof l.text === 'string' && l.text.trim().length > 0)
    .map((l) => ({
      startSec: Number.isFinite(l.startSec) ? Math.max(0, Math.min(safeDuration - 0.1, l.startSec)) : 0,
      endSec: Number.isFinite(l.endSec) ? Math.max(0, Math.min(safeDuration, l.endSec)) : 0,
      text: l.text.trim(),
      swaras: l.swaras?.trim() || defaultLabel,
    }))
    .sort((a, b) => a.startSec - b.startSec);

  const result: LyricLine[] = [];
  for (let i = 0; i < valid.length; i++) {
    const cur = valid[i];
    const nextStart = i + 1 < valid.length ? valid[i + 1].startSec : safeDuration;
    const prevEnd = result.length > 0 ? result[result.length - 1].endTime : 0;

    // Preserve real gaps (intro / interlude), only push forward if overlapping previous line
    const start = Math.max(prevEnd, Math.min(safeDuration - 0.15, cur.startSec));
    const maxEnd = nextStart > start + 0.15 ? nextStart : safeDuration;
    const desiredEnd = cur.endSec > start + 0.15 ? cur.endSec : Math.min(maxEnd, start + 3.0);
    const end = Math.min(safeDuration, Math.min(maxEnd, Math.max(start + 0.15, desiredEnd)));

    result.push({
      time: Number(start.toFixed(1)),
      endTime: Number(end.toFixed(1)),
      text: cur.text,
      swaras: cur.swaras,
    });
  }
  return result;
}

/**
 * Shifts all lyric lines by deltaSec (e.g. -0.5s or +0.5s fine-tuning) clamped to [0, durationSec].
 */
export function shiftLyricLines(
  lines: LyricLine[],
  deltaSec: number,
  durationSec: number
): LyricLine[] {
  const safeDuration = Math.max(1, durationSec);
  return lines.map((line) => {
    const span = Math.max(0.2, line.endTime - line.time);
    const nextTime = Math.max(0, Math.min(safeDuration - 0.2, line.time + deltaSec));
    const nextEnd = Math.min(safeDuration, Math.max(nextTime + 0.2, nextTime + span));
    return {
      ...line,
      time: Number(nextTime.toFixed(1)),
      endTime: Number(nextEnd.toFixed(1)),
    };
  });
}

/**
 * Parses standard synced LRC lyrics ([MM:SS.xx] Lyric text) into LyricLine[].
 */
export function parseLrcLyrics(lrcText: string, durationSec: number): LyricLine[] {
  const safeDuration = Math.max(1, durationSec);
  const raw: Array<{ startSec: number; text: string }> = [];
  const lineRe = /\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\]/g;

  for (const row of lrcText.split(/\r?\n/)) {
    const trimmed = row.trim();
    if (!trimmed) continue;
    const timestamps: number[] = [];
    let match: RegExpExecArray | null;
    lineRe.lastIndex = 0;
    while ((match = lineRe.exec(trimmed)) !== null) {
      timestamps.push(Number(match[1]) * 60 + Number(match[2]));
    }
    const text = trimmed.replace(lineRe, '').trim();
    if (!text || timestamps.length === 0) continue;
    for (const ts of timestamps) {
      raw.push({ startSec: ts, text });
    }
  }

  raw.sort((a, b) => a.startSec - b.startSec);
  return raw.map((item, idx) => {
    const nextStart = idx + 1 < raw.length ? raw[idx + 1].startSec : safeDuration;
    const time = Math.max(0, Math.min(safeDuration - 0.2, item.startSec));
    const endTime = Math.min(safeDuration, Math.max(time + 0.3, nextStart));
    return {
      time: Number(time.toFixed(1)),
      endTime: Number(endTime.toFixed(1)),
      text: item.text,
      swaras: 'Imported LRC sync',
    };
  });
}

export interface SyncedLyricState {
  activeIndex: number;
  previousLine: LyricLine | null;
  activeLine: LyricLine | null;
  nextLine: LyricLine | null;
  upcomingLine: LyricLine | null;
  lineProgress: number; // 0..1 across active line
  activeWordIndex: number; // index into words of active line
  words: string[];
  activeNote: MelodyNote | null;
  nextNote: MelodyNote | null;
  nextNoteInSec: number | null;
  overallProgress: number; // 0..1 across entire song
  isIntro: boolean;
  introEndsInSec: number | null;
  isInterlude: boolean;
  interludeEndsInSec: number | null;
}

/**
 * Pure synchronizer computing the continuous scrolling lyric window,
 * progressive word-by-word highlight, intro/interlude countdowns, and upcoming swara cue.
 */
export function computeSyncedLyrics(
  lyrics: LyricLine[],
  notes: MelodyNote[],
  timeSec: number,
  durationSec: number
): SyncedLyricState {
  const safeDuration = Math.max(0.1, durationSec);
  const clampedTime = Math.max(0, Math.min(safeDuration, timeSec));
  const overallProgress = clampedTime / safeDuration;

  // Locate active and upcoming melody note
  let activeNote: MelodyNote | null = null;
  let nextNote: MelodyNote | null = null;
  for (const n of notes) {
    if (clampedTime >= n.startTime && clampedTime <= n.startTime + n.duration) {
      activeNote = n;
    } else if (!nextNote && n.startTime > clampedTime) {
      nextNote = n;
    }
  }
  const nextNoteInSec = nextNote
    ? Number(Math.max(0, nextNote.startTime - clampedTime).toFixed(1))
    : null;

  if (lyrics.length === 0) {
    return {
      activeIndex: -1,
      previousLine: null,
      activeLine: null,
      nextLine: null,
      upcomingLine: null,
      lineProgress: 0,
      activeWordIndex: -1,
      words: [],
      activeNote,
      nextNote,
      nextNoteInSec,
      overallProgress,
      isIntro: false,
      introEndsInSec: null,
      isInterlude: false,
      interludeEndsInSec: null,
    };
  }

  // Case 1: Instrumental intro before the very first vocal lyric starts
  if (clampedTime < lyrics[0].time) {
    return {
      activeIndex: -1,
      previousLine: null,
      activeLine: null,
      nextLine: lyrics[0] ?? null,
      upcomingLine: lyrics[1] ?? null,
      lineProgress: 0,
      activeWordIndex: -1,
      words: [],
      activeNote,
      nextNote,
      nextNoteInSec,
      overallProgress,
      isIntro: true,
      introEndsInSec: Number(Math.max(0, lyrics[0].time - clampedTime).toFixed(1)),
      isInterlude: false,
      interludeEndsInSec: null,
    };
  }

  // Case 2: Exact active lyric line
  let activeIndex = lyrics.findIndex(
    (line) => clampedTime >= line.time && clampedTime < line.endTime
  );

  // Case 3: Between two lines (musical break / interlude) or past the final line
  if (activeIndex === -1) {
    if (clampedTime >= lyrics[lyrics.length - 1].endTime) {
      activeIndex = lyrics.length - 1;
    } else {
      const nextIdx = lyrics.findIndex((line) => line.time > clampedTime);
      const prevIdx = nextIdx > 0 ? nextIdx - 1 : 0;
      const gap = nextIdx >= 0 ? lyrics[nextIdx].time - lyrics[prevIdx].endTime : 0;
      if (nextIdx >= 0 && gap >= 1.2) {
        return {
          activeIndex: -1,
          previousLine: lyrics[prevIdx] ?? null,
          activeLine: null,
          nextLine: lyrics[nextIdx] ?? null,
          upcomingLine: lyrics[nextIdx + 1] ?? null,
          lineProgress: 0,
          activeWordIndex: -1,
          words: [],
          activeNote,
          nextNote,
          nextNoteInSec,
          overallProgress,
          isIntro: false,
          introEndsInSec: null,
          isInterlude: true,
          interludeEndsInSec: Number(Math.max(0, lyrics[nextIdx].time - clampedTime).toFixed(1)),
        };
      }
      activeIndex = nextIdx >= 0 ? nextIdx : lyrics.length - 1;
    }
  }

  const activeLine = lyrics[activeIndex] ?? null;
  const previousLine = activeIndex > 0 ? lyrics[activeIndex - 1] : null;
  const nextLine = activeIndex + 1 < lyrics.length ? lyrics[activeIndex + 1] : null;
  const upcomingLine = activeIndex + 2 < lyrics.length ? lyrics[activeIndex + 2] : null;

  const words = activeLine
    ? activeLine.text.split(/\s+/).filter(Boolean)
    : [];

  let lineProgress = 0;
  let activeWordIndex = 0;
  if (activeLine && words.length > 0) {
    const lineDur = Math.max(0.1, activeLine.endTime - activeLine.time);
    lineProgress = Math.max(0, Math.min(1, (clampedTime - activeLine.time) / lineDur));
    if (clampedTime < activeLine.time) {
      activeWordIndex = -1;
    } else if (clampedTime >= activeLine.endTime) {
      activeWordIndex = words.length - 1;
    } else {
      activeWordIndex = Math.min(
        words.length - 1,
        Math.floor(lineProgress * words.length)
      );
    }
  }

  return {
    activeIndex,
    previousLine,
    activeLine,
    nextLine,
    upcomingLine,
    lineProgress,
    activeWordIndex,
    words,
    activeNote,
    nextNote,
    nextNoteInSec,
    overallProgress,
    isIntro: false,
    introEndsInSec: null,
    isInterlude: false,
    interludeEndsInSec: null,
  };
}
