import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Play,
  Volume2,
  Sparkles,
  Loader2,
  FileText,
  AudioLines,
  AlertTriangle,
} from 'lucide-react';
import {
  CoachingPlan,
  MistakeCategory,
  PitchFrame,
  SongTrack,
  VocalMistake,
  VocalReport,
} from '../types/vocal';
import {
  centsBetweenMidis,
  classifyTechniqueFromFeatures,
  computeTimeDomainFeatures,
  estimatePitchYin,
  freqToMidi,
  getRaagaById,
  isPitchInRaaga,
  midiToNoteName,
  midiToSwara,
} from '../utils/musicTheory';
import {
  buildVocalReport,
  generateDemoPerformanceFrames,
  getActiveTargetNote,
} from '../utils/mistakeAnalyzer';
import { studioAudio } from '../utils/audioEngine';
import { ContinuousLyrics } from './ContinuousLyrics';
import { getLanguageName, getUiStrings } from '../data/i18n';
import { getMistakeUi, localizeMistake } from '../data/mistakeI18n';
import { ResolvedLyricsResult } from '../utils/languageRules';

interface LiveSingViewProps {
  song: SongTrack;
  nativeLanguage: string;
  resolvedLyrics: ResolvedLyricsResult;
  onReportGenerated: (report: VocalReport) => void;
  onAttachCoaching: (reportId: string, plan: CoachingPlan) => void;
  onOpenReports: () => void;
}

type SessionState = 'idle' | 'recording-mic' | 'running-demo' | 'complete';

const CATEGORY_COLOR: Record<MistakeCategory, string> = {
  raaga: 'text-rose-700',
  rhythm: 'text-amber-700',
  tempo: 'text-indigo-700',
  latency: 'text-slate-700',
};

export const LiveSingView: React.FC<LiveSingViewProps> = ({
  song,
  nativeLanguage,
  resolvedLyrics,
  onReportGenerated,
  onAttachCoaching,
  onOpenReports,
}) => {
  const ui = getUiStrings(nativeLanguage);
  const mUi = getMistakeUi(nativeLanguage);
  const [sessionState, setSessionState] = useState<SessionState>('idle');
  const [currentTime, setCurrentTime] = useState(0);
  const [frames, setFrames] = useState<PitchFrame[]>([]);
  const [latestFrame, setLatestFrame] = useState<PitchFrame | null>(null);
  const [report, setReport] = useState<VocalReport | null>(null);
  const [mistakeFilter, setMistakeFilter] = useState<'all' | MistakeCategory>('all');
  const [micError, setMicError] = useState<string | null>(null);
  const [isCoachingLoading, setIsCoachingLoading] = useState(false);
  const [coachingError, setCoachingError] = useState<string | null>(null);
  const [coachingPlan, setCoachingPlan] = useState<CoachingPlan | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const framesRef = useRef<PitchFrame[]>([]);
  const recentMidisRef = useRef<number[]>([]);
  const demoTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const audioCueRef = useRef<HTMLAudioElement | null>(null);

  const raaga = getRaagaById(song.raagaId);

  const cleanupSession = () => {
    if (demoTimerRef.current !== null) {
      window.clearInterval(demoTimerRef.current);
      demoTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      void micCtxRef.current.close();
      micCtxRef.current = null;
    }
    studioAudio.stop();
  };

  useEffect(() => {
    cleanupSession();
    setSessionState('idle');
    setCurrentTime(0);
    setFrames([]);
    framesRef.current = [];
    setLatestFrame(null);
    setReport(null);
    setCoachingPlan(null);
    setCoachingError(null);
    setMicError(null);
    return () => {
      cleanupSession();
      if (audioCueRef.current) {
        audioCueRef.current.pause();
      }
    };
  }, [song.id]);

  // Draw real-time Pitch Contour & Raaga Ribbon Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 900;
    const height = canvas.clientHeight || 280;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // High-contrast studio pitch viewport
    ctx.fillStyle = '#0B1220';
    ctx.fillRect(0, 0, width, height);

    const minMidi = song.saMidi - 4;
    const maxMidi = song.saMidi + 16;
    const padLeft = 56;
    const padRight = 20;
    const padTop = 20;
    const padBottom = 30;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const xForTime = (t: number) =>
      padLeft + Math.max(0, Math.min(1, t / Math.max(1, song.duration))) * plotW;
    const yForMidi = (m: number) =>
      padTop + (1 - (m - minMidi) / (maxMidi - minMidi)) * plotH;

    // Horizontal grid lines for allowed raaga swaras (skip overlapping adjacent label text)
    ctx.font = '10px "JetBrains Mono", monospace';
    let lastLabelY = -999;
    for (let m = Math.ceil(minMidi); m <= Math.floor(maxMidi); m++) {
      const semi = ((m - song.saMidi) % 12 + 12) % 12;
      if (!raaga.allowedSemitones.includes(semi)) continue;
      const y = yForMidi(m);
      ctx.strokeStyle = semi === 0 ? 'rgba(45, 212, 191, 0.28)' : 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = semi === 0 ? 1.2 : 1;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();

      if (semi === 0 || Math.abs(y - lastLabelY) >= 13) {
        ctx.fillStyle = semi === 0 ? '#5EEAD4' : '#94A3B8';
        ctx.fillText(midiToSwara(m, song.saMidi), 12, y + 3);
        lastLabelY = y;
      }
    }

    // Beat vertical pulse lines for rhythm tracking
    const beatSec = 60 / song.bpm;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let bt = 0; bt <= song.duration; bt += beatSec) {
      const bx = xForTime(bt);
      ctx.beginPath();
      ctx.moveTo(bx, padTop);
      ctx.lineTo(bx, height - padBottom);
      ctx.stroke();
    }

    // Target melody reference ribbon
    for (const note of song.notes) {
      const x1 = xForTime(note.startTime);
      const x2 = xForTime(note.startTime + note.duration);
      const y = yForMidi(note.midi);
      ctx.fillStyle = 'rgba(20, 184, 166, 0.18)';
      ctx.strokeStyle = '#2DD4BF';
      ctx.lineWidth = 1.5;
      ctx.fillRect(x1, y - 9, Math.max(4, x2 - x1), 18);
      ctx.strokeRect(x1, y - 9, Math.max(4, x2 - x1), 18);

      const baseSwara = note.swara.replace(/['.]/g, '');
      const baseLyric = note.lyric.replace(/['.]/g, '');
      const ribbonLabel =
        baseSwara.toLowerCase() === baseLyric.toLowerCase()
          ? note.swara
          : `${note.swara} · ${note.lyric}`;
      ctx.fillStyle = '#CCFBF1';
      ctx.font = '10px "DM Sans", sans-serif';
      ctx.fillText(ribbonLabel, x1 + 4, y - 13);
    }

    // Singer live F0 contour points colored by semantic pitch/raaga accuracy
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      if (f.midi === null) continue;
      const x = xForTime(f.time);
      const y = Math.max(padTop, Math.min(height - padBottom, yForMidi(f.midi)));
      const absCents = Math.abs(f.centsError ?? 0);

      let color = '#10B981'; // accurate emerald
      if (!f.inRaaga || absCents > 60) {
        color = '#EF4444'; // out of raaga / major error crimson
      } else if (absCents > 25) {
        color = '#F59E0B'; // slight drift amber
      }

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Connect consecutive voiced points close in time
      if (i > 0) {
        const prev = frames[i - 1];
        if (prev.midi !== null && f.time - prev.time < 0.25) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(xForTime(prev.time), Math.max(padTop, Math.min(height - padBottom, yForMidi(prev.midi))));
          ctx.lineTo(x, y);
          ctx.stroke();
        }
      }
    }

    // Playhead
    const px = xForTime(currentTime);
    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px, padTop);
    ctx.lineTo(px, height - padBottom);
    ctx.stroke();

    // Time axis footer
    ctx.fillStyle = '#94A3B8';
    ctx.font = '10px "JetBrains Mono", monospace';
    for (let s = 0; s <= Math.floor(song.duration); s += 2) {
      ctx.fillText(`${s}s`, xForTime(s) - 4, height - 10);
    }
  }, [song, raaga, frames, currentTime]);

  const finishSession = (collected: PitchFrame[], mode: 'microphone' | 'demo-take') => {
    cleanupSession();
    const built = buildVocalReport(song, collected, mode);
    setReport(built);
    setSessionState('complete');
    setCurrentTime(song.duration);
    onReportGenerated(built);
  };

  // Real-time Microphone Capture + YIN Pitch Detection
  const handleStartMicrophone = async () => {
    cleanupSession();
    setMicError(null);
    setReport(null);
    setCoachingPlan(null);
    setCoachingError(null);
    framesRef.current = [];
    recentMidisRef.current = [];
    setFrames([]);
    setLatestFrame(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          'Microphone access is not available in this browser. Use "Run Demo Take" to test real-time detection.'
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      micStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      micCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      // Vocal-band pre-filter (70 Hz – 4.2 kHz) cuts room rumble and hiss before YIN & centroid analysis
      const hpFilter = ctx.createBiquadFilter();
      hpFilter.type = 'highpass';
      hpFilter.frequency.value = 70;
      const lpFilter = ctx.createBiquadFilter();
      lpFilter.type = 'lowpass';
      lpFilter.frequency.value = 4200;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(hpFilter);
      hpFilter.connect(lpFilter);
      lpFilter.connect(analyser);

      const timeBuf = new Float32Array(analyser.fftSize);
      const freqBuf = new Uint8Array(analyser.frequencyBinCount);
      const baseLatencyMs = Math.round(((ctx.baseLatency ?? 0.012) + (ctx.outputLatency ?? 0.018)) * 1000);

      setSessionState('recording-mic');
      const startedAt = performance.now();

      // Play accompaniment BGM gently while singing
      let songEnded = false;
      let playbackFailed: string | null = null;
      studioAudio.playSong(song, {
        vocalLevel: 0.25,
        bgmLevel: 0.72,
        playbackRate: 1.0,
        onProgress: () => {},
        onEnded: () => {
          songEnded = true;
        },
        onError: (msg) => {
          playbackFailed = msg;
        },
      });

      const loop = () => {
        if (playbackFailed) {
          cleanupSession();
          setSessionState('idle');
          setMicError(`Audio playback failed: ${playbackFailed}`);
          return;
        }

        const audioClock = studioAudio.getCurrentTime();
        const isPlayingAudio = studioAudio.isAudioPlaying();
        const elapsed = audioClock !== null ? audioClock : (performance.now() - startedAt) / 1000;

        if (songEnded || elapsed >= song.duration) {
          finishSession(framesRef.current, 'microphone');
          return;
        }

        // Hold teleprompter strictly synced while uploaded <audio> is buffering or hasn't started
        if (audioClock !== null && (!isPlayingAudio || audioClock <= 0.01)) {
          setCurrentTime(audioClock);
          rafRef.current = window.requestAnimationFrame(loop);
          return;
        }

        const t0 = performance.now();
        analyser.getFloatTimeDomainData(timeBuf);
        analyser.getByteFrequencyData(freqBuf);

        const { rms, zcr } = computeTimeDomainFeatures(timeBuf);
        const pitch = estimatePitchYin(timeBuf, ctx.sampleRate);

        // Spectral centroid proxy
        let weightedSum = 0;
        let magSum = 0;
        const binHz = ctx.sampleRate / analyser.fftSize;
        for (let b = 0; b < freqBuf.length; b++) {
          const m = freqBuf[b];
          weightedSum += m * b * binHz;
          magSum += m;
        }
        const centroid = magSum > 0 ? weightedSum / magSum : 0;

        const target = getActiveTargetNote(song.notes, elapsed);
        let midi: number | null = null;
        let centsError: number | null = null;
        let inRaaga = true;

        if (pitch.freqHz !== null) {
          midi = freqToMidi(pitch.freqHz);
          recentMidisRef.current.push(midi);
          if (recentMidisRef.current.length > 14) {
            recentMidisRef.current.shift();
          }
          if (target) {
            centsError = Math.round(centsBetweenMidis(midi, target.midi));
          }
          inRaaga = isPitchInRaaga(midi, song.saMidi, raaga).inRaaga;
        }

        const tech = classifyTechniqueFromFeatures({
          recentMidis: recentMidisRef.current,
          rms,
          zcr,
          spectralCentroidHz: centroid,
          currentHz: pitch.freqHz,
          pitchConfidence: pitch.confidence,
        });

        const dspMs = Number((performance.now() - t0).toFixed(2));
        const frame: PitchFrame = {
          time: Number(elapsed.toFixed(2)),
          detectedHz: pitch.freqHz ? Number(pitch.freqHz.toFixed(1)) : null,
          midi: midi !== null ? Number(midi.toFixed(2)) : null,
          confidence: pitch.confidence,
          targetMidi: target?.midi ?? null,
          targetSwara: target?.swara ?? null,
          centsError,
          rms,
          zcr,
          spectralCentroidHz: Math.round(centroid),
          measuredLatencyMs: Math.max(12, Math.round(baseLatencyMs + dspMs)),
          dspProcessingMs: dspMs,
          inRaaga,
          technique: tech.technique,
        };

        framesRef.current.push(frame);
        setFrames([...framesRef.current]);
        setLatestFrame(frame);
        setCurrentTime(elapsed);

        rafRef.current = window.requestAnimationFrame(loop);
      };

      rafRef.current = window.requestAnimationFrame(loop);
    } catch (err: unknown) {
      cleanupSession();
      setSessionState('idle');
      setMicError(
        err instanceof Error
          ? err.message
          : 'Could not open microphone. Try "Run Demo Take" to preview mistake detection and AI coaching.'
      );
    }
  };

  // Simulated Demo Take (with realistic intentional mistakes for instant testing)
  const handleRunDemoTake = () => {
    cleanupSession();
    setMicError(null);
    setReport(null);
    setCoachingPlan(null);
    setCoachingError(null);

    const allFrames = generateDemoPerformanceFrames(song);
    framesRef.current = [];
    setFrames([]);
    setLatestFrame(null);
    setCurrentTime(0);
    setSessionState('running-demo');

    // Step through 6 frames per 80ms tick -> finishes full song in ~2.2 seconds!
    let cursor = 0;
    demoTimerRef.current = window.setInterval(() => {
      const nextCursor = Math.min(allFrames.length, cursor + 6);
      const slice = allFrames.slice(cursor, nextCursor);
      framesRef.current = [...framesRef.current, ...slice];
      cursor = nextCursor;

      const last = slice[slice.length - 1] ?? null;
      setFrames(framesRef.current);
      if (last) {
        setLatestFrame(last);
        setCurrentTime(last.time);
      }

      if (cursor >= allFrames.length) {
        if (demoTimerRef.current !== null) {
          window.clearInterval(demoTimerRef.current);
          demoTimerRef.current = null;
        }
        finishSession(allFrames, 'demo-take');
      }
    }, 65);
  };

  const handleStopSession = () => {
    const mode = sessionState === 'recording-mic' ? 'microphone' : 'demo-take';
    if (framesRef.current.length >= 6) {
      finishSession(framesRef.current, mode);
    } else {
      cleanupSession();
      setSessionState('idle');
    }
  };

  const handleRequestCoaching = async () => {
    if (!report) return;
    setIsCoachingLoading(true);
    setCoachingError(null);
    try {
      const resp = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          songTitle: report.songTitle,
          raagaName: report.raagaName,
          bpm: report.bpm,
          pitchAccuracyPct: report.pitchAccuracyPct,
          raagaAdherencePct: report.raagaAdherencePct,
          rhythmStabilityPct: report.rhythmStabilityPct,
          tempoDriftBpm: report.tempoDriftBpm,
          avgLatencyMs: report.avgLatencyMs,
          aestheticScore: report.aestheticScore,
          dominantTechnique: report.dominantTechnique,
          mistakes: report.mistakes,
          nativeLanguage,
          nativeLanguageName: getLanguageName(nativeLanguage),
        }),
      });
      const data = (await resp.json()) as CoachingPlan & { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not generate AI coaching plan.');
      }
      setCoachingPlan(data);
      onAttachCoaching(report.id, data);
    } catch (err: unknown) {
      setCoachingError(err instanceof Error ? err.message : 'Unable to reach AI Coach.');
    } finally {
      setIsCoachingLoading(false);
    }
  };

  const handleSpeakCue = async (text: string) => {
    setIsSpeaking(true);
    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, nativeLanguage }),
      });
      const data = (await resp.json()) as { audioBase64?: string; mimeType?: string; error?: string };
      if (!resp.ok || !data.audioBase64) {
        throw new Error(data.error || 'Speech cue unavailable.');
      }
      if (audioCueRef.current) {
        audioCueRef.current.pause();
      }
      const audio = new Audio(`data:${data.mimeType ?? 'audio/wav'};base64,${data.audioBase64}`);
      audioCueRef.current = audio;
      audio.onended = () => setIsSpeaking(false);
      await audio.play();
    } catch (err: unknown) {
      setCoachingError(err instanceof Error ? err.message : 'Speech playback failed.');
      setIsSpeaking(false);
    }
  };

  const isRunning = sessionState === 'recording-mic' || sessionState === 'running-demo';
  const filteredMistakes: VocalMistake[] = report
    ? report.mistakes.filter((m) => mistakeFilter === 'all' || m.category === mistakeFilter)
    : [];

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-teal-800">
            Steps 03–05 · {raaga.name} · {song.bpm} BPM
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            {song.title}
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isRunning ? (
            <>
              <button
                type="button"
                onClick={handleRunDemoTake}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                Run Demo Take (With Mistakes)
              </button>
              <button
                type="button"
                onClick={() => void handleStartMicrophone()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                Start Mic Session
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={handleStopSession}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              Stop &amp; Analyze
            </button>
          )}
        </div>
      </div>

      {micError && (
        <div
          role="alert"
          className="px-4 py-3 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" aria-hidden="true" />
          <span>{micError}</span>
        </div>
      )}

      {/* Real-Time Pitch & Raaga Ribbon Canvas */}
      <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="font-semibold text-slate-900">
            Real-Time Pitch Contour &amp; Raaga Ribbon
          </div>
          <div className="flex items-center gap-4 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-1 bg-emerald-500 rounded-full" aria-hidden="true" />
              On pitch (±25¢)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-1 bg-amber-500 rounded-full" aria-hidden="true" />
              Drift (±25–60¢)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-1 bg-rose-500 rounded-full" aria-hidden="true" />
              Out of raaga (&gt;60¢)
            </span>
          </div>
        </div>
        <div className="p-3 bg-[#0B1220]">
          <canvas
            ref={canvasRef}
            data-testid="live-pitch-canvas"
            className="w-full h-[270px] block rounded"
            aria-label="Real-time vocal pitch contour compared against target raaga melody"
          />
        </div>

        {/* Live Telemetry Strip (tabular numerals) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 border-t border-slate-100">
          <div className="px-4 py-3">
            <div className="text-[11px] text-slate-500">
              {report ? mUi.kpiRaaga : mUi.currentSwaraLabel}
            </div>
            <div className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5">
              {report
                ? `${report.raagaAdherencePct}%`
                : latestFrame?.midi
                ? `${midiToSwara(latestFrame.midi, song.saMidi)} · ${midiToNoteName(
                    latestFrame.midi
                  )}`
                : '—'}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] text-slate-500">
              {report ? mUi.kpiRhythm : mUi.pitchErrorLabel}
            </div>
            <div
              className={`font-mono text-base font-semibold tabular-nums mt-0.5 ${
                report
                  ? 'text-slate-900'
                  : latestFrame?.centsError == null
                  ? 'text-slate-900'
                  : Math.abs(latestFrame.centsError) <= 25
                  ? 'text-emerald-700'
                  : Math.abs(latestFrame.centsError) <= 60
                  ? 'text-amber-700'
                  : 'text-rose-700'
              }`}
            >
              {report
                ? `${report.rhythmStabilityPct}%`
                : latestFrame?.centsError != null
                ? `${latestFrame.centsError > 0 ? '+' : ''}${latestFrame.centsError}¢`
                : '—'}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] text-slate-500">{mUi.detectedTechLabel}</div>
            <div className="font-mono text-base font-semibold text-slate-900 mt-0.5">
              {latestFrame?.technique ?? '—'}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] text-slate-500">{mUi.kpiPitch}</div>
            <div className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5">
              {report ? `${report.pitchAccuracyPct}%` : isRunning ? 'Tracking...' : '—'}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] text-slate-500">{mUi.dspLatencyLabel}</div>
            <div className="font-mono text-base font-semibold text-teal-800 tabular-nums mt-0.5">
              {latestFrame ? `${latestFrame.dspProcessingMs.toFixed(2)} ms` : '—'}
            </div>
          </div>
          <div className="px-4 py-3">
            <div className="text-[11px] text-slate-500">{mUi.audioLatencyLabel}</div>
            <div className="font-mono text-base font-semibold text-slate-900 tabular-nums mt-0.5">
              {latestFrame ? `${Math.round(latestFrame.measuredLatencyMs)} ms` : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* Continuous Lyrics Teleprompter (synced in real time while singing) */}
      <ContinuousLyrics
        song={song}
        currentTime={currentTime}
        isRunning={isRunning}
        displayLines={resolvedLyrics.lines}
        languageLabel={resolvedLyrics.displayLanguageLabel}
        headingText={ui.continuousLyricsTitle}
      />

      {/* Bottom 2-column: Mistake Detection & AI Vocal Coach */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Step 4: Detected Mistakes */}
        <section className="lg:col-span-7 bg-white rounded-lg border border-slate-200">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {mUi.mistakeLogTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {report
                  ? mUi.issuesFoundText(report.mistakes.length)
                  : mUi.noSessionYet}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md flex-wrap">
              {(['all', 'raaga', 'rhythm', 'tempo', 'latency'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMistakeFilter(cat)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer transition-colors whitespace-nowrap ${
                    mistakeFilter === cat
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat === 'all' ? mUi.filterAll : mUi.categories[cat]}
                </button>
              ))}
            </div>
          </div>

          {!report ? (
            <div className="p-8 text-center space-y-3">
              <AudioLines className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-700">{mUi.noSessionYet}</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Click <strong>Run Demo Take (With Mistakes)</strong> to watch real-time DSP pitch
                analysis detect raaga slips, late rhythm onsets, tempo drift, and latency spikes.
              </p>
            </div>
          ) : filteredMistakes.length === 0 ? (
            <div className="p-8 text-center text-sm text-emerald-700">
              {mUi.noMistakesInCat}
            </div>
          ) : (
            <div className="divide-y divide-slate-100" data-testid="live-mistake-list">
              {filteredMistakes.map((m) => {
                const loc = localizeMistake(m, nativeLanguage);
                return (
                  <div key={m.id} className="px-5 py-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 text-xs flex-wrap">
                        <span className={`font-semibold ${CATEGORY_COLOR[m.category]}`}>
                          {mUi.categories[m.category]}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono text-slate-500 tabular-nums">
                          {m.timestamp.toFixed(1)}s
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-600">{mUi.severities[m.severity]}</span>
                      </div>

                      {typeof m.targetMidi === 'number' && (
                        <button
                          type="button"
                          onClick={() =>
                            studioAudio.playCorrectedPhrase(m.targetMidi!, m.sungMidi)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-3 h-3" aria-hidden="true" />
                          {mUi.hearCorrection}
                        </button>
                      )}
                    </div>

                    <div className="text-sm font-medium text-slate-900">
                      “{loc.lyric}” — {mUi.targetLabel} <span className="font-mono">{m.targetValue}</span>, {mUi.sungLabel}{' '}
                      <span className="font-mono">{m.sungValue}</span> ({loc.deviationText})
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{loc.correctionTip}</p>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Step 5: AI Vocal Coach */}
        <section className="lg:col-span-5 bg-white rounded-lg border border-slate-200 p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {mUi.aiCoachTitle}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {ui.lyricsRuleHint}
              </p>
            </div>
            {report && (
              <button
                type="button"
                onClick={onOpenReports}
                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                {mUi.viewFullReport}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={!report || isCoachingLoading}
              onClick={() => void handleRequestCoaching()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-800 rounded-md transition-colors cursor-pointer disabled:opacity-50"
            >
              {isCoachingLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {isCoachingLoading ? mUi.generatingCoaching : mUi.getAiCorrection}
            </button>

            {coachingPlan && (
              <button
                type="button"
                disabled={isSpeaking}
                onClick={() =>
                  void handleSpeakCue(
                    `${coachingPlan.summary} ${coachingPlan.priorityFocus}. ${coachingPlan.raagaGuidance}`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer disabled:opacity-50"
              >
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                {isSpeaking ? mUi.speaking : mUi.speakCue}
              </button>
            )}
          </div>

          {coachingError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-md"
            >
              {coachingError}
            </div>
          )}

          {coachingPlan ? (
            <div className="space-y-4 pt-2 border-t border-slate-100 text-xs">
              <div>
                <h3 className="font-semibold text-slate-900">{mUi.summaryWord}</h3>
                <p className="text-slate-600 mt-1 leading-relaxed">{coachingPlan.summary}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <div className="font-semibold text-slate-800">{mUi.raagaGuidance}</div>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">
                    {coachingPlan.raagaGuidance}
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-slate-800">{mUi.rhythmTempoLabel}</div>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">
                    {coachingPlan.rhythmAndTempoTip}
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-slate-800">{mUi.breathTechniqueLabel}</div>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">
                    {coachingPlan.breathingTip} {coachingPlan.techniqueCue}
                  </p>
                </div>
                <div>
                  <div className="font-semibold text-slate-800">{mUi.latencyFixLabel}</div>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">
                    {coachingPlan.latencyAdvice}
                  </p>
                </div>
              </div>
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="font-semibold text-slate-900">{mUi.targetedDrillsLabel}</div>
                {coachingPlan.drills.map((d, i) => (
                  <div key={i} className="p-3 bg-slate-50 rounded-md space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{d.title}</span>
                      <span className="font-mono text-[11px] text-teal-800">{d.duration}</span>
                    </div>
                    <p className="text-slate-600 leading-relaxed">{d.steps}</p>
                    <p className="text-[11px] text-slate-500">
                      {mUi.goalLabel}: {d.targetMetric}
                    </p>
                  </div>
                ))}
              </div>
              <p className="text-teal-800 font-medium pt-1">{coachingPlan.encouragement}</p>
            </div>
          ) : (
            <div className="pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
              {report ? (
                <p>
                  {mUi.kpiOverall}: <strong className="font-mono">{report.overallScore}/100</strong>{' '}
                  ({mUi.kpiPitch}: {report.pitchAccuracyPct}%, {mUi.kpiRaaga}: {report.raagaAdherencePct}%).
                </p>
              ) : (
                <p>{mUi.noSessionYet}</p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
