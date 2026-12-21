import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlignJustify, ListMusic } from 'lucide-react';
import { SongTrack } from '../types/vocal';
import { computeSyncedLyrics, formatTimestamp } from '../utils/lyricsSync';

interface ContinuousLyricsProps {
  song: SongTrack;
  currentTime: number;
  isRunning: boolean;
  displayLines?: SongTrack['lyrics'];
  languageLabel?: string;
  headingText?: string;
}

export const ContinuousLyrics: React.FC<ContinuousLyricsProps> = ({
  song,
  currentTime,
  isRunning,
  displayLines,
  languageLabel,
  headingText,
}) => {
  const [viewMode, setViewMode] = useState<'teleprompter' | 'sheet'>('teleprompter');
  const [fontScale, setFontScale] = useState<'md' | 'lg' | 'xl'>('lg');

  const activeLyrics = displayLines ?? song.lyrics;
  const activeRowRef = useRef<HTMLDivElement | null>(null);
  const synced = useMemo(
    () => computeSyncedLyrics(activeLyrics, song.notes, currentTime, song.duration),
    [activeLyrics, song.notes, currentTime, song.duration]
  );

  useEffect(() => {
    if (viewMode === 'sheet' && synced.activeIndex >= 0 && activeRowRef.current) {
      activeRowRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [viewMode, synced.activeIndex]);

  const activeTextSize =
    fontScale === 'xl'
      ? 'text-2xl sm:text-3xl'
      : fontScale === 'lg'
      ? 'text-xl sm:text-2xl'
      : 'text-lg sm:text-xl';

  return (
    <section
      aria-label="Continuous singing lyrics"
      className="bg-white rounded-lg border border-slate-200 overflow-hidden"
    >
      {/* Header bar */}
      <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <h2 className="text-sm font-semibold text-slate-900">
            {headingText ?? 'Continuous Lyrics Teleprompter'}
          </h2>
          {languageLabel && (
            <span className="text-xs text-teal-800 font-medium">
              {languageLabel}
            </span>
          )}
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            {formatTimestamp(currentTime)} / {formatTimestamp(song.duration)}
          </span>
          {synced.activeNote ? (
            <span className="text-xs font-mono text-teal-800">
              Sing now: {synced.activeNote.swara} ({synced.activeNote.technique})
            </span>
          ) : synced.nextNote && synced.nextNoteInSec !== null ? (
            <span className="text-xs font-mono text-slate-500">
              Next swara: {synced.nextNote.swara} in {synced.nextNoteInSec.toFixed(1)}s
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {/* Font size toggle */}
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() =>
                setFontScale((s) => (s === 'xl' ? 'lg' : s === 'lg' ? 'md' : 'md'))
              }
              aria-label="Decrease lyrics text size"
              className="px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white rounded cursor-pointer transition-colors"
            >
              A-
            </button>
            <button
              type="button"
              onClick={() =>
                setFontScale((s) => (s === 'md' ? 'lg' : s === 'lg' ? 'xl' : 'xl'))
              }
              aria-label="Increase lyrics text size"
              className="px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-white rounded cursor-pointer transition-colors"
            >
              A+
            </button>
          </div>

          {/* Mode switch */}
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('teleprompter')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer transition-colors ${
                viewMode === 'teleprompter'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ListMusic className="w-3 h-3" aria-hidden="true" />
              Teleprompter
            </button>
            <button
              type="button"
              onClick={() => setViewMode('sheet')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer transition-colors ${
                viewMode === 'sheet'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <AlignJustify className="w-3 h-3" aria-hidden="true" />
              Full Sheet
            </button>
          </div>
        </div>
      </div>

      {/* Continuous Song Progress Bar */}
      <div className="w-full h-1 bg-slate-100" aria-hidden="true">
        <div
          className="h-full bg-teal-600 transition-[width] duration-75 ease-linear"
          style={{ width: `${(synced.overallProgress * 100).toFixed(1)}%` }}
        />
      </div>

      {/* Teleprompter View (Previous -> Active word-by-word -> Next -> Upcoming) */}
      {activeLyrics.length === 0 ? (
        <div className="px-6 py-8 text-center text-sm text-slate-500">
          No lyrics loaded for this track yet. Upload a song in Studio and run Auto-Transcribe Lyrics.
        </div>
      ) : viewMode === 'teleprompter' ? (
        <div
          data-testid="continuous-lyrics-teleprompter"
          className="px-6 py-6 sm:py-7 bg-[#0F172A] text-white space-y-3 text-center select-none"
        >
          {/* Previous line (soft dimmed context) */}
          <div className="min-h-[1.5rem] text-sm text-slate-400/75 transition-opacity duration-200 truncate">
            {synced.previousLine ? synced.previousLine.text : '\u00A0'}
          </div>

          {/* Active line with live word-by-word karaoke highlight OR instrumental intro/break countdown */}
          {synced.isIntro || synced.isInterlude ? (
            <div className="space-y-2 py-2" data-testid="lyrics-wait-cue">
              <div className="text-xs font-mono uppercase tracking-wider text-teal-300">
                {synced.isIntro
                  ? `Instrumental Intro · Lyrics start at ${formatTimestamp(synced.nextLine?.time ?? 0)} (in ${(synced.introEndsInSec ?? 0).toFixed(1)}s)`
                  : `Music Break · Next line at ${formatTimestamp(synced.nextLine?.time ?? 0)} (in ${(synced.interludeEndsInSec ?? 0).toFixed(1)}s)`}
              </div>
              <p className={`font-display font-semibold text-slate-300 ${activeTextSize}`}>
                {synced.nextLine ? `Get ready: “${synced.nextLine.text}”` : 'Listening...'}
              </p>
              <div className="max-w-md mx-auto h-1 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400/80 transition-[width] duration-75 ease-linear"
                  style={{
                    width: `${(() => {
                      if (synced.isIntro && synced.nextLine && synced.nextLine.time > 0) {
                        return Math.max(0, Math.min(100, (currentTime / synced.nextLine.time) * 100)).toFixed(1);
                      }
                      if (synced.isInterlude && synced.previousLine && synced.nextLine) {
                        const span = Math.max(0.1, synced.nextLine.time - synced.previousLine.endTime);
                        return Math.max(0, Math.min(100, ((currentTime - synced.previousLine.endTime) / span) * 100)).toFixed(1);
                      }
                      return '0';
                    })()}%`,
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-2 py-1">
              <p
                className={`font-display font-bold tracking-tight leading-snug ${activeTextSize}`}
                aria-live={isRunning ? 'polite' : 'off'}
              >
                {synced.words.map((word, idx) => {
                  const isPast = idx < synced.activeWordIndex;
                  const isCurrent = idx === synced.activeWordIndex && (isRunning || currentTime > 0);
                  return (
                    <span
                      key={`${synced.activeIndex}-${idx}`}
                      className={`inline-block mr-2.5 transition-colors duration-100 ${
                        isCurrent
                          ? 'text-teal-300 underline decoration-teal-400 decoration-2 underline-offset-4'
                          : isPast
                          ? 'text-white'
                          : currentTime === 0 && !isRunning
                          ? 'text-slate-100'
                          : 'text-slate-400'
                      }`}
                    >
                      {word}
                    </span>
                  );
                })}
              </p>
              {synced.activeLine && (
                <div className="text-xs font-mono text-teal-300/90 tracking-wide">
                  {formatTimestamp(synced.activeLine.time)} – {formatTimestamp(synced.activeLine.endTime)} · {synced.activeLine.swaras}
                </div>
              )}
              {/* Smooth line-level timing bar */}
              <div className="max-w-md mx-auto h-1 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-teal-400 transition-[width] duration-75 ease-linear"
                  style={{ width: `${(synced.lineProgress * 100).toFixed(1)}%` }}
                />
              </div>
            </div>
          )}

          {/* Next line (clear lookahead for breath prep; avoid duplicating "Get ready" during intro/interlude) */}
          <div className="min-h-[1.5rem] text-base text-slate-300 transition-opacity duration-200">
            {synced.isIntro || synced.isInterlude
              ? synced.upcomingLine?.text ?? '\u00A0'
              : synced.nextLine
              ? synced.nextLine.text
              : 'End of vocal track'}
          </div>

          {/* Upcoming line (subtle continuity cue) */}
          <div className="min-h-[1.25rem] text-xs text-slate-500 transition-opacity duration-200">
            {!(synced.isIntro || synced.isInterlude) && synced.upcomingLine
              ? synced.upcomingLine.text
              : '\u00A0'}
          </div>
        </div>
      ) : (
        /* Full Sheet continuous scrolling view */
        <div
          data-testid="continuous-lyrics-sheet"
          className="px-6 py-5 divide-y divide-slate-100 max-h-[260px] overflow-y-auto"
        >
          {activeLyrics.map((line, idx) => {
            const isActive = idx === synced.activeIndex;
            const isPast = synced.activeIndex >= 0 && idx < synced.activeIndex;
            return (
              <div
                key={`${line.time}-${idx}`}
                ref={isActive ? activeRowRef : null}
                className={`py-3 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 transition-colors ${
                  isActive
                    ? 'text-teal-900 font-semibold'
                    : isPast
                    ? 'text-slate-400'
                    : 'text-slate-700'
                }`}
              >
                <div className="flex items-baseline gap-3">
                  <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                    {formatTimestamp(line.time)}
                  </span>
                  <span className="text-sm">{line.text}</span>
                </div>
                <span className="text-xs font-mono text-teal-800 sm:text-right shrink-0">
                  {line.swaras}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
