import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Square,
  Mic,
  Volume2,
  VolumeX,
  Upload,
  FileAudio,
  Wand2,
  ArrowRight,
  Loader2,
  Clock,
  FileText,
} from 'lucide-react';
import { SongTrack } from '../types/vocal';
import { getRaagaById, RAAGAS, NOTE_NAMES } from '../utils/musicTheory';
import { studioAudio } from '../utils/audioEngine';
import { SUPPORTED_LANGUAGES, getLanguageName, getUiStrings } from '../data/i18n';
import { ResolvedLyricsResult } from '../utils/languageRules';
import {
  formatTimestamp,
  normalizeTimedLines,
  parseLrcLyrics,
  parseTimestamp,
  shiftLyricLines,
} from '../utils/lyricsSync';

interface StudioViewProps {
  songs: SongTrack[];
  selectedSong: SongTrack;
  nativeLanguage: string;
  resolvedLyrics: ResolvedLyricsResult;
  onSelectSong: (song: SongTrack) => void;
  onUpdateSong: (updated: SongTrack) => void;
  onUploadFile: (file: File) => void;
  onGoToSing: () => void;
  lastUploadBase64: { songId: string; base64: string; mimeType: string } | null;
  isAutoTranscribing?: boolean;
  autoTranscribeError?: string | null;
}

export const StudioView: React.FC<StudioViewProps> = ({
  songs,
  selectedSong,
  nativeLanguage,
  resolvedLyrics,
  onSelectSong,
  onUpdateSong,
  onUploadFile,
  onGoToSing,
  lastUploadBase64,
  isAutoTranscribing = false,
  autoTranscribeError = null,
}) => {
  const ui = getUiStrings(nativeLanguage);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [vocalLevel, setVocalLevel] = useState(0.85);
  const [bgmLevel, setBgmLevel] = useState(0.75);
  const [vocalMuted, setVocalMuted] = useState(false);
  const [bgmMuted, setBgmMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [isSeparating, setIsSeparating] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [editingLineIdx, setEditingLineIdx] = useState<number | null>(null);
  const [editingTimeText, setEditingTimeText] = useState('');

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lrcInputRef = useRef<HTMLInputElement>(null);

  const raaga = getRaagaById(selectedSong.raagaId);
  const busyTranscribing = isTranscribing || isAutoTranscribing;
  const shownTranscribeError = transcribeError || autoTranscribeError;

  // Stop audio on unmount or song switch
  useEffect(() => {
    studioAudio.stop();
    setIsPlaying(false);
    setCurrentTime(0);
    setTranscribeError(null);
    return () => {
      studioAudio.stop();
    };
  }, [selectedSong.id]);

  // Keep live mixer faders synced during playback
  useEffect(() => {
    studioAudio.setLevels(vocalMuted ? 0 : vocalLevel, bgmMuted ? 0 : bgmLevel);
  }, [vocalLevel, bgmLevel, vocalMuted, bgmMuted]);

  // Draw crisp dual-branch Log-Mel & Vocal/BGM stem energy spectrogram canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 720;
    const height = canvas.clientHeight || 200;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Dark instrument viewport for crisp spectral readability
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(0, 0, width, height);

    const cols = 88;
    const rows = 28;
    const cellW = width / cols;
    const cellH = height / rows;
    const progressRatio = selectedSong.duration > 0 ? currentTime / selectedSong.duration : 0;

    // Draw simulated dual-branch Log-Mel energy bands driven by real melody notes & stem levels
    const vScale = vocalMuted ? 0 : vocalLevel;
    const bScale = bgmMuted ? 0 : bgmLevel;

    for (let c = 0; c < cols; c++) {
      const t = (c / cols) * selectedSong.duration;
      const activeNote = selectedSong.notes.find(
        (n) => t >= n.startTime && t <= n.startTime + n.duration
      );
      const passed = c / cols <= progressRatio;

      for (let r = 0; r < rows; r++) {
        const freqNorm = 1 - r / rows; // 0 = low bass, 1 = high air
        let energy = 0.04;

        // BGM bed: lower drone & rhythmic pulse
        const beatPhase = ((t * selectedSong.bpm) / 60) % 1;
        const kick = Math.exp(-beatPhase * 6) * 0.45;
        if (freqNorm < 0.28) {
          energy += (0.28 + kick) * bScale * (1 - freqNorm * 2.2);
        }

        // Vocal stem: fundamental + 2nd & 3rd harmonics
        if (activeNote) {
          const noteNorm = Math.max(0.18, Math.min(0.82, (activeNote.midi - 52) / 28));
          const dist1 = Math.abs(freqNorm - noteNorm);
          const dist2 = Math.abs(freqNorm - Math.min(0.95, noteNorm * 1.45));
          const dist3 = Math.abs(freqNorm - Math.min(0.97, noteNorm * 1.85));
          const harmonic =
            Math.exp(-(dist1 * dist1) / 0.0025) * 0.92 +
            Math.exp(-(dist2 * dist2) / 0.0035) * 0.48 +
            Math.exp(-(dist3 * dist3) / 0.004) * 0.26;
          energy += harmonic * vScale;
        } else if (selectedSong.source === 'uploaded') {
          // Subtle vocal-band texture for uploaded audio
          const wave = Math.sin(c * 0.45 + r * 0.3) * 0.5 + 0.5;
          energy += wave * 0.28 * (freqNorm > 0.25 && freqNorm < 0.72 ? vScale : bScale);
        }

        const clamped = Math.min(1, energy);
        if (clamped < 0.07) continue;

        if (passed && isPlaying) {
          ctx.fillStyle = `rgba(45, 212, 191, ${0.15 + clamped * 0.8})`;
        } else if (freqNorm < 0.26) {
          ctx.fillStyle = `rgba(99, 102, 241, ${0.14 + clamped * 0.62})`;
        } else {
          ctx.fillStyle = `rgba(20, 184, 166, ${0.1 + clamped * 0.78})`;
        }
        ctx.fillRect(c * cellW + 0.5, r * cellH + 0.5, Math.max(1, cellW - 1), Math.max(1, cellH - 1));
      }
    }

    // Playhead line
    if (progressRatio > 0 && progressRatio <= 1) {
      const px = progressRatio * width;
      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
      ctx.stroke();
    }

    // Subtle horizontal frequency reference labels
    ctx.fillStyle = 'rgba(226, 232, 240, 0.75)';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText('Vocals · 4 kHz', 10, 16);
    ctx.fillText('Mid · 1 kHz', 10, height * 0.5);
    ctx.fillText('BGM · 120 Hz', 10, height - 10);
  }, [selectedSong, currentTime, isPlaying, vocalLevel, bgmLevel, vocalMuted, bgmMuted]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      studioAudio.stop();
      setIsPlaying(false);
      return;
    }
    setIsPlaying(true);
    studioAudio.playSong(selectedSong, {
      vocalLevel: vocalMuted ? 0 : vocalLevel,
      bgmLevel: bgmMuted ? 0 : bgmLevel,
      playbackRate,
      onProgress: (t) => setCurrentTime(t),
      onEnded: () => {
        setIsPlaying(false);
        setCurrentTime(0);
      },
    });
  };

  const handleRunSeparation = () => {
    setIsSeparating(true);
    window.setTimeout(() => {
      onUpdateSong({
        ...selectedSong,
        separationApplied: true,
        stemProfile: {
          vocalEnergyRatio: selectedSong.stemProfile?.vocalEnergyRatio ?? 0.61,
          bgmEnergyRatio: selectedSong.stemProfile?.bgmEnergyRatio ?? 0.39,
          estimatedSnrDb: selectedSong.stemProfile?.estimatedSnrDb ?? 17.8,
          detectedPitchRange: selectedSong.stemProfile?.detectedPitchRange ?? 'C4 – C5',
        },
      });
      setIsSeparating(false);
    }, 650);
  };

  const handleTranscribeLyrics = async () => {
    setTranscribeError(null);
    if (!lastUploadBase64 || lastUploadBase64.songId !== selectedSong.id) {
      setTranscribeError(
        'Upload an audio file (MP3, WAV, M4A, or WebM) to run Gemini lyric transcription on real vocal audio.'
      );
      return;
    }

    setIsTranscribing(true);
    try {
      const resp = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: lastUploadBase64.base64,
          mimeType: lastUploadBase64.mimeType,
          nativeLanguage,
          songLanguage: selectedSong.songLanguage ?? 'auto',
          durationSec: selectedSong.duration,
        }),
      });
      type TimedLine = { startSec: number; endSec: number; text: string };
      const data = (await resp.json()) as {
        detectedLanguage?: string;
        originalTimedLines?: TimedLine[];
        englishTimedLines?: TimedLine[];
        originalLines?: string[];
        englishLines?: string[];
        transcript?: string;
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || 'Transcription failed.');
      }

      const fallbackLines = (data.transcript || '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

      const originalTimed = Array.isArray(data.originalTimedLines)
        ? data.originalTimedLines.filter((l) => l && typeof l.text === 'string' && l.text.trim())
        : [];
      const englishTimed = Array.isArray(data.englishTimedLines)
        ? data.englishTimedLines.filter((l) => l && typeof l.text === 'string' && l.text.trim())
        : [];

      const originalTexts =
        originalTimed.length > 0
          ? originalTimed.map((l) => l.text.trim())
          : Array.isArray(data.originalLines) && data.originalLines.length > 0
          ? data.originalLines.map((l) => l.trim()).filter(Boolean)
          : fallbackLines;

      const englishTexts =
        englishTimed.length > 0
          ? englishTimed.map((l) => l.text.trim())
          : Array.isArray(data.englishLines) && data.englishLines.length > 0
          ? data.englishLines.map((l) => l.trim()).filter(Boolean)
          : originalTexts;

      if (originalTexts.length === 0) {
        setTranscribeError('No sung lyrics were detected in this audio clip.');
        return;
      }

      const detected =
        data.detectedLanguage ||
        (selectedSong.songLanguage && selectedSong.songLanguage !== 'auto'
          ? selectedSong.songLanguage
          : 'en');

      const introOffset = Math.min(
        Math.max(0, selectedSong.duration * 0.6),
        Math.max(0, selectedSong.firstVocalTimeSec ?? 0)
      );

      const buildTimedLines = (
        timed: TimedLine[],
        plain: string[],
        label: string
      ) => {
        if (timed.length > 0 && timed.length === plain.length) {
          return timed.map((item, idx) => {
            const rawStart = Number.isFinite(item.startSec) ? item.startSec : introOffset;
            const rawEnd = Number.isFinite(item.endSec) ? item.endSec : rawStart + 2.5;
            const time = Math.max(0, Math.min(selectedSong.duration - 0.2, rawStart));
            const nextStart =
              idx + 1 < timed.length && Number.isFinite(timed[idx + 1].startSec)
                ? timed[idx + 1].startSec
                : selectedSong.duration;
            const cappedEnd = Math.min(
              selectedSong.duration,
              Math.max(time + 0.25, Math.min(rawEnd, nextStart > time ? nextStart : selectedSong.duration))
            );
            return {
              time: Number(time.toFixed(1)),
              endTime: Number(cappedEnd.toFixed(1)),
              text: item.text.trim(),
              swaras: label,
            };
          });
        }
        // Fallback when only plain lines were returned: start at detected vocal entry, never 0.0s intro
        const usableDuration = Math.max(1, selectedSong.duration - introOffset);
        const slice = usableDuration / plain.length;
        return plain.map((text, idx) => ({
          time: Number((introOffset + idx * slice).toFixed(1)),
          endTime: Number(Math.min(selectedSong.duration, introOffset + (idx + 1) * slice).toFixed(1)),
          text,
          swaras: label,
        }));
      };

      const origLyricObjs =
        originalTimed.length > 0
          ? normalizeTimedLines(
              originalTimed,
              selectedSong.duration,
              `Auto-synced (${getLanguageName(detected)})`
            )
          : buildTimedLines(
              originalTimed,
              originalTexts,
              `Auto-synced (${getLanguageName(detected)})`
            );
      const alignedEnglishTimed =
        englishTimed.length === origLyricObjs.length
          ? englishTimed.map((item, i) => ({
              startSec: origLyricObjs[i].time,
              endSec: origLyricObjs[i].endTime,
              text: item.text,
            }))
          : origLyricObjs.length === englishTexts.length
          ? origLyricObjs.map((l, i) => ({
              startSec: l.time,
              endSec: l.endTime,
              text: englishTexts[i],
            }))
          : englishTimed;
      const engLyricObjs = normalizeTimedLines(
        alignedEnglishTimed,
        selectedSong.duration,
        'Pronunciation in English'
      );

      const firstVocalSec =
        origLyricObjs.length > 0 ? origLyricObjs[0].time : selectedSong.firstVocalTimeSec;

      onUpdateSong({
        ...selectedSong,
        detectedLanguage: detected,
        firstVocalTimeSec: firstVocalSec,
        lyrics: origLyricObjs,
        lyricsInEnglish: engLyricObjs,
        localizedLyrics: {
          ...(selectedSong.localizedLyrics ?? {}),
          [detected]: origLyricObjs,
          en: engLyricObjs,
        },
      });
    } catch (err: unknown) {
      setTranscribeError(err instanceof Error ? err.message : 'Unable to transcribe audio.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('audio/')) {
      onUploadFile(file);
    }
  };

  const displayLyrics = resolvedLyrics.lines;
  const activeLyric = displayLyrics.find(
    (l) => currentTime >= l.time && currentTime < l.endTime
  ) ?? null;

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Intro & Single Focal CTA */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-6 border-b border-slate-200">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium text-teal-800 tracking-wide">
            Real-time vocal coaching · DAVA-Pro multi-task studio
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 leading-tight [text-wrap:balance]">
            {ui.heroTitle}
          </h1>
          <p className="text-[15px] text-slate-600 leading-relaxed">
            {ui.lyricsRuleHint}
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToSing}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
        >
          <Mic className="w-4 h-4" aria-hidden="true" />
          {ui.startSinging}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Main 2-column Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Upload & Song Library */}
        <section className="lg:col-span-4 space-y-6">
          {/* Upload Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`bg-white rounded-lg border p-5 transition-colors ${
              isDragging
                ? 'border-teal-600 bg-teal-50/40'
                : 'border-slate-200'
            }`}
          >
            <h2 className="text-sm font-semibold text-slate-900">
              01. Upload Audio Track
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Drop an MP3, WAV, M4A, or OGG song. Audio stays in your browser for stem filtering
              and sends securely only if you click Auto-Transcribe Lyrics.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onUploadFile(file);
                  e.target.value = '';
                }
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 w-full py-2.5 px-4 border border-dashed border-slate-300 hover:border-teal-600 rounded-md text-xs font-semibold text-slate-700 hover:text-teal-800 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              Choose audio file
            </button>
          </div>

          {/* Song Library List */}
          <div className="bg-white rounded-lg border border-slate-200">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Studio Library</h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {songs.length} tracks
              </span>
            </div>
            <div className="divide-y divide-slate-100">
              {songs.map((song) => {
                const active = song.id === selectedSong.id;
                const songRaaga = getRaagaById(song.raagaId);
                return (
                  <button
                    key={song.id}
                    type="button"
                    onClick={() => onSelectSong(song)}
                    className={`w-full text-left px-5 py-3.5 transition-colors cursor-pointer flex items-start gap-3 ${
                      active ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <FileAudio
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        active ? 'text-teal-700' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <div
                        className={`text-sm font-semibold truncate ${
                          active ? 'text-teal-900' : 'text-slate-900'
                        }`}
                      >
                        {song.title}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                        <span>{songRaaga.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{song.bpm} BPM</span>
                        <span aria-hidden="true">·</span>
                        <span>{song.source === 'uploaded' ? 'Uploaded' : 'Demo'}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Raaga & Tonic Calibration */}
          <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Raaga &amp; Tonic Settings
            </h2>
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="studio-raaga-select"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  Target Raaga
                </label>
                <select
                  id="studio-raaga-select"
                  value={selectedSong.raagaId}
                  onChange={(e) =>
                    onUpdateSong({ ...selectedSong, raagaId: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  {RAAGAS.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.westernEquivalent})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="studio-sa-select"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Tonic (Sa)
                  </label>
                  <select
                    id="studio-sa-select"
                    value={selectedSong.saMidi}
                    onChange={(e) => {
                      const sa = Number(e.target.value);
                      onUpdateSong({
                        ...selectedSong,
                        saMidi: sa,
                        keyLabel: `Sa = ${NOTE_NAMES[sa % 12]}4`,
                      });
                    }}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                  >
                    {[60, 61, 62, 63, 64, 65, 67, 69].map((m) => (
                      <option key={m} value={m}>
                        {NOTE_NAMES[m % 12]}4 ({m})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="studio-bpm-input"
                    className="block text-xs font-medium text-slate-600 mb-1"
                  >
                    Tempo (BPM)
                  </label>
                  <input
                    id="studio-bpm-input"
                    type="number"
                    min={50}
                    max={200}
                    value={selectedSong.bpm}
                    onChange={(e) =>
                      onUpdateSong({
                        ...selectedSong,
                        bpm: Math.max(50, Math.min(200, Number(e.target.value) || 96)),
                      })
                    }
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="studio-song-lang-select"
                  className="block text-xs font-medium text-slate-600 mb-1"
                >
                  {ui.songLanguageLabel}
                </label>
                <select
                  id="studio-song-lang-select"
                  value={selectedSong.songLanguage ?? 'auto'}
                  onChange={(e) => {
                    const lang = e.target.value;
                    onUpdateSong({
                      ...selectedSong,
                      songLanguage: lang,
                      detectedLanguage: lang === 'auto' ? undefined : lang,
                    });
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
                >
                  <option value="auto">Auto Detect</option>
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeLabel} ({l.label})
                    </option>
                  ))}
                </select>
              </div>
              {selectedSong.source === 'uploaded' && (
                <div
                  data-testid="studio-raaga-detection"
                  className="text-xs text-teal-900 bg-teal-50/70 border border-teal-200/80 rounded-md px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                >
                  <span>
                    Detected: <strong className="font-semibold">{raaga.name}</strong>
                    {typeof selectedSong.raagaConfidencePct === 'number' &&
                      selectedSong.raagaConfidencePct > 0 && (
                        <span className="font-mono tabular-nums text-teal-800">
                          {' '}
                          ({selectedSong.raagaConfidencePct}% match)
                        </span>
                      )}
                  </span>
                  <span className="font-mono tabular-nums text-teal-800">
                    Intro ends: {(selectedSong.firstVocalTimeSec ?? 0).toFixed(1)}s
                  </span>
                </div>
              )}
              <p className="text-xs text-slate-500 leading-relaxed pt-1">
                {raaga.description} Swaras:{' '}
                <span className="font-mono text-slate-700">{raaga.characteristicPhrase}</span>
              </p>
            </div>
          </div>
        </section>

        {/* Right column: Stem Separation Console, Spectrogram, Lyrics */}
        <section className="lg:col-span-8 space-y-6">
          {/* Stem Separation Mixer & Spectrogram */}
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  02. {selectedSong.title}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                  <span>
                    {raaga.name}
                    {typeof selectedSong.raagaConfidencePct === 'number' &&
                    selectedSong.raagaConfidencePct > 0
                      ? ` (${selectedSong.raagaConfidencePct}%)`
                      : ''}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{selectedSong.bpm} BPM</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {selectedSong.duration.toFixed(1)}s
                  </span>
                  {(selectedSong.firstVocalTimeSec ?? 0) > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        Vocals {(selectedSong.firstVocalTimeSec ?? 0).toFixed(1)}s
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>
                    {selectedSong.separationApplied
                      ? 'Spectral filter active (Vocals + BGM, non-neural)'
                      : 'Ready to filter'}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleRunSeparation}
                  disabled={isSeparating}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {isSeparating ? 'Isolating...' : 'Re-run Separation'}
                </button>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Square className="w-3.5 h-3.5" aria-hidden="true" />
                      Stop
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" aria-hidden="true" />
                      Preview Stems
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Dual-branch Log-Mel Spectrogram Canvas */}
            <div className="p-4 bg-[#0B1220]">
              <canvas
                ref={canvasRef}
                data-testid="studio-spectrogram"
                className="w-full h-[196px] block rounded"
                aria-label="Dual-branch log-Mel spectrogram preview of separated BGM and vocal stems"
              />
              <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono text-slate-400 tabular-nums">
                <span>
                  {currentTime.toFixed(1)}s / {selectedSong.duration.toFixed(1)}s
                </span>
                <span>
                  SNR {selectedSong.stemProfile?.estimatedSnrDb ?? 18.0} dB · Range{' '}
                  {selectedSong.stemProfile?.detectedPitchRange ?? 'C4 – C5'}
                </span>
              </div>
            </div>

            {/* Stem Faders Row */}
            <div className="px-6 py-5 grid grid-cols-1 sm:grid-cols-3 gap-6 border-t border-slate-100">
              {/* Vocal Stem Control */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="vocal-fader" className="text-xs font-semibold text-slate-800">
                    Vocal Guide Stem
                  </label>
                  <button
                    type="button"
                    onClick={() => setVocalMuted((m) => !m)}
                    aria-label={vocalMuted ? 'Unmute vocal stem' : 'Mute vocal stem'}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-teal-800 cursor-pointer"
                  >
                    {vocalMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    )}
                    <span className="font-mono tabular-nums">
                      {vocalMuted ? 'Muted' : `${Math.round(vocalLevel * 100)}%`}
                    </span>
                  </button>
                </div>
                <input
                  id="vocal-fader"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={vocalLevel}
                  onChange={(e) => {
                    setVocalMuted(false);
                    setVocalLevel(Number(e.target.value));
                  }}
                  className="studio-fader w-full"
                />
                <p className="text-[11px] text-slate-500">
                  Web Audio bandpass 260 Hz – 3.6 kHz (approx., non-neural)
                </p>
              </div>

              {/* BGM Stem Control */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="bgm-fader" className="text-xs font-semibold text-slate-800">
                    BGM / Tanpura &amp; Pulse
                  </label>
                  <button
                    type="button"
                    onClick={() => setBgmMuted((m) => !m)}
                    aria-label={bgmMuted ? 'Unmute BGM stem' : 'Mute BGM stem'}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-teal-800 cursor-pointer"
                  >
                    {bgmMuted ? (
                      <VolumeX className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5 text-indigo-700" aria-hidden="true" />
                    )}
                    <span className="font-mono tabular-nums">
                      {bgmMuted ? 'Muted' : `${Math.round(bgmLevel * 100)}%`}
                    </span>
                  </button>
                </div>
                <input
                  id="bgm-fader"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={bgmLevel}
                  onChange={(e) => {
                    setBgmMuted(false);
                    setBgmLevel(Number(e.target.value));
                  }}
                  className="studio-fader w-full"
                />
                <p className="text-[11px] text-slate-500">
                  Low-shelf &amp; mid-notch harmonic bed
                </p>
              </div>

              {/* Practice Tempo Control */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">Practice Speed</span>
                  <span className="text-xs font-mono text-slate-700 tabular-nums">
                    {playbackRate.toFixed(2)}×
                  </span>
                </div>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                  {[0.75, 1.0, 1.25].map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => setPlaybackRate(rate)}
                      className={`flex-1 py-1 text-xs font-medium rounded transition-colors cursor-pointer tabular-nums ${
                        playbackRate === rate
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {rate}×
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">
                  Slow down to nail tricky gamaka phrases
                </p>
              </div>
            </div>
          </div>

          {/* Extracted Lyrics & Swara Alignment */}
          <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Extracted Lyrics &amp; Line-by-Line Sync
                </h2>
                <p
                  data-testid="studio-lyrics-rule"
                  className="text-xs text-teal-800 mt-0.5 font-medium"
                >
                  {resolvedLyrics.reason}
                  {displayLyrics.length > 0 && (
                    <span className="text-slate-500 font-normal ml-2 font-mono tabular-nums">
                      · Vocals start at {formatTimestamp(displayLyrics[0].time)} ({displayLyrics.length} lines)
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {displayLyrics.length > 0 && (
                  <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-md text-[11px] font-mono">
                    <span className="px-1.5 text-slate-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      Sync
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const shifted = shiftLyricLines(selectedSong.lyrics, -0.5, selectedSong.duration);
                        const shiftedEng = shiftLyricLines(selectedSong.lyricsInEnglish ?? [], -0.5, selectedSong.duration);
                        const nextLocalized = Object.fromEntries(
                          Object.entries(selectedSong.localizedLyrics ?? {}).map(([k, v]) => [
                            k,
                            shiftLyricLines(v, -0.5, selectedSong.duration),
                          ])
                        );
                        onUpdateSong({
                          ...selectedSong,
                          firstVocalTimeSec: shifted[0]?.time ?? selectedSong.firstVocalTimeSec,
                          lyrics: shifted,
                          lyricsInEnglish: shiftedEng,
                          localizedLyrics: nextLocalized,
                        });
                      }}
                      className="px-2 py-1 text-slate-700 hover:bg-white rounded cursor-pointer transition-colors"
                      title="Make lyrics appear 0.5 seconds earlier"
                    >
                      -0.5s
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const shifted = shiftLyricLines(selectedSong.lyrics, 0.5, selectedSong.duration);
                        const shiftedEng = shiftLyricLines(selectedSong.lyricsInEnglish ?? [], 0.5, selectedSong.duration);
                        const nextLocalized = Object.fromEntries(
                          Object.entries(selectedSong.localizedLyrics ?? {}).map(([k, v]) => [
                            k,
                            shiftLyricLines(v, 0.5, selectedSong.duration),
                          ])
                        );
                        onUpdateSong({
                          ...selectedSong,
                          firstVocalTimeSec: shifted[0]?.time ?? selectedSong.firstVocalTimeSec,
                          lyrics: shifted,
                          lyricsInEnglish: shiftedEng,
                          localizedLyrics: nextLocalized,
                        });
                      }}
                      className="px-2 py-1 text-slate-700 hover:bg-white rounded cursor-pointer transition-colors"
                      title="Make lyrics appear 0.5 seconds later"
                    >
                      +0.5s
                    </button>
                  </div>
                )}

                <input
                  ref={lrcInputRef}
                  type="file"
                  accept=".lrc,.txt"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const text = await file.text();
                    const parsed = parseLrcLyrics(text, selectedSong.duration);
                    if (parsed.length === 0) {
                      setTranscribeError('No [MM:SS.xx] timestamps found in that .lrc file.');
                    } else {
                      setTranscribeError(null);
                      const lang = selectedSong.detectedLanguage || (selectedSong.songLanguage !== 'auto' ? selectedSong.songLanguage : 'en') || 'en';
                      onUpdateSong({
                        ...selectedSong,
                        firstVocalTimeSec: parsed[0].time,
                        lyrics: parsed,
                        lyricsInEnglish: parsed,
                        localizedLyrics: {
                          ...(selectedSong.localizedLyrics ?? {}),
                          [lang]: parsed,
                          en: parsed,
                        },
                      });
                    }
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => lrcInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                  Import .LRC
                </button>
                <button
                  type="button"
                  onClick={() => void handleTranscribeLyrics()}
                  disabled={busyTranscribing}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {busyTranscribing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  {busyTranscribing ? 'Syncing Lines...' : 'Auto-Sync Lyrics'}
                </button>
              </div>
            </div>

            {busyTranscribing && (
              <div
                data-testid="studio-transcribing-banner"
                className="px-3.5 py-2.5 text-xs text-teal-900 bg-teal-50 border border-teal-200 rounded-md flex items-center gap-2"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin text-teal-700 shrink-0" aria-hidden="true" />
                <span>
                  Listening to the audio timeline to detect every lyric line and its exact vocal start time...
                </span>
              </div>
            )}

            {shownTranscribeError && (
              <div
                role="alert"
                className="px-3.5 py-2.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md"
              >
                {shownTranscribeError}
              </div>
            )}

            <div className="divide-y divide-slate-100" data-testid="studio-lyrics-list">
              {displayLyrics.map((line, idx) => {
                const isActive = activeLyric && activeLyric.time === line.time && isPlaying;
                const isEditing = editingLineIdx === idx;
                return (
                  <div
                    key={`${line.time}-${idx}`}
                    className={`py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      isActive ? 'text-teal-900 bg-teal-50/50 -mx-2 px-2 rounded' : 'text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => {
                          setIsPlaying(true);
                          setCurrentTime(line.time);
                          studioAudio.playSong(selectedSong, {
                            vocalLevel: vocalMuted ? 0 : vocalLevel,
                            bgmLevel: bgmMuted ? 0 : bgmLevel,
                            playbackRate,
                            startTimeSec: line.time,
                            onProgress: (t) => setCurrentTime(t),
                            onEnded: () => {
                              setIsPlaying(false);
                              setCurrentTime(0);
                            },
                          });
                        }}
                        aria-label={`Play from ${formatTimestamp(line.time)}`}
                        title={`Preview audio from ${formatTimestamp(line.time)}`}
                        className="p-1 rounded hover:bg-teal-100 text-teal-700 shrink-0 cursor-pointer transition-colors"
                      >
                        <Play className="w-3 h-3" aria-hidden="true" />
                      </button>

                      {isEditing ? (
                        <input
                          type="text"
                          value={editingTimeText}
                          autoFocus
                          aria-label="Edit line start timestamp"
                          onChange={(e) => setEditingTimeText(e.target.value)}
                          onBlur={() => {
                            const parsed = parseTimestamp(editingTimeText);
                            if (parsed !== null) {
                              const applyEdit = (list: SongTrack['lyrics']) => {
                                if (!list[idx]) return list;
                                const updated = list.map((item, i) => {
                                  if (i !== idx) return item;
                                  const span = Math.max(0.5, item.endTime - item.time);
                                  const nextStart = Math.max(0, Math.min(selectedSong.duration - 0.2, parsed));
                                  return {
                                    ...item,
                                    time: Number(nextStart.toFixed(1)),
                                    endTime: Number(Math.min(selectedSong.duration, nextStart + span).toFixed(1)),
                                  };
                                });
                                return normalizeTimedLines(
                                  updated.map((u) => ({
                                    startSec: u.time,
                                    endSec: u.endTime,
                                    text: u.text,
                                    swaras: u.swaras,
                                  })),
                                  selectedSong.duration,
                                  ''
                                );
                              };
                              const nextOrig = applyEdit(selectedSong.lyrics);
                              const nextEng = selectedSong.lyricsInEnglish
                                ? applyEdit(selectedSong.lyricsInEnglish)
                                : undefined;
                              const nextLoc = Object.fromEntries(
                                Object.entries(selectedSong.localizedLyrics ?? {}).map(([k, v]) => [k, applyEdit(v)])
                              );
                              onUpdateSong({
                                ...selectedSong,
                                firstVocalTimeSec: nextOrig[0]?.time ?? selectedSong.firstVocalTimeSec,
                                lyrics: nextOrig,
                                lyricsInEnglish: nextEng,
                                localizedLyrics: nextLoc,
                              });
                            }
                            setEditingLineIdx(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                            if (e.key === 'Escape') setEditingLineIdx(null);
                          }}
                          className="w-16 px-1.5 py-0.5 text-xs font-mono border border-teal-500 rounded bg-white text-slate-900"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLineIdx(idx);
                            setEditingTimeText(formatTimestamp(line.time));
                          }}
                          title="Click to adjust exact start time (MM:SS.S)"
                          className="text-xs font-mono text-slate-500 hover:text-teal-800 hover:underline tabular-nums shrink-0 cursor-pointer"
                        >
                          {formatTimestamp(line.time)}
                        </button>
                      )}
                      <span className="text-sm font-medium truncate">{line.text}</span>
                    </div>
                    <span className="text-xs font-mono text-teal-800 sm:text-right shrink-0">
                      {line.swaras}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
