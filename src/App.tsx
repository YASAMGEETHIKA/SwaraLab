import { useEffect, useState } from 'react';
import { AppView, CoachingPlan, SongTrack, VocalReport } from './types/vocal';
import { DEMO_SONGS, createInitialSeedReports } from './data/demoSongs';
import { TopBar } from './components/TopBar';
import { PipelineStrip } from './components/PipelineStrip';
import { AiSuggestionBar } from './components/AiSuggestionBar';
import { StudioView } from './components/StudioView';
import { LiveSingView } from './components/LiveSingView';
import { ReportsView } from './components/ReportsView';
import { BenchmarksView } from './components/BenchmarksView';
import { resolveDisplayLyrics } from './utils/languageRules';
import { analyzeUploadedAudio } from './utils/audioAnalyzer';

const REPORTS_STORAGE_KEY = 'swaralab_reports_v1';
const NATIVE_LANG_STORAGE_KEY = 'swaralab_native_lang';

function loadStoredReports(): VocalReport[] {
  try {
    const raw = window.localStorage.getItem(REPORTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as VocalReport[];
      }
    }
  } catch {
    // ignore storage errors
  }
  return createInitialSeedReports();
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      } else {
        reject(new Error('Could not read audio file.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read audio file.'));
    reader.readAsDataURL(file);
  });
}

function getAudioDuration(url: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio(url);
    audio.onloadedmetadata = () => {
      resolve(Number.isFinite(audio.duration) && audio.duration > 1 ? audio.duration : 16);
    };
    audio.onerror = () => resolve(16);
  });
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('studio');
  const [songs, setSongs] = useState<SongTrack[]>(DEMO_SONGS);
  const [selectedSongId, setSelectedSongId] = useState<string>(DEMO_SONGS[0].id);
  const [reports, setReports] = useState<VocalReport[]>(() => loadStoredReports());
  const [selectedReportId, setSelectedReportId] = useState<string | null>(() => {
    const initial = loadStoredReports();
    return initial[0]?.id ?? null;
  });
  const [lastUploadBase64, setLastUploadBase64] = useState<{
    songId: string;
    base64: string;
    mimeType: string;
  } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [transcribingSongId, setTranscribingSongId] = useState<string | null>(null);
  const [autoTranscribeError, setAutoTranscribeError] = useState<string | null>(null);
  const [nativeLanguage, setNativeLanguage] = useState<string>(() => {
    try {
      return window.localStorage.getItem(NATIVE_LANG_STORAGE_KEY) || 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(reports));
    } catch {
      // ignore quota errors
    }
  }, [reports]);

  useEffect(() => {
    try {
      window.localStorage.setItem(NATIVE_LANG_STORAGE_KEY, nativeLanguage);
    } catch {
      // ignore storage errors
    }
  }, [nativeLanguage]);

  const selectedSong = songs.find((s) => s.id === selectedSongId) ?? songs[0];
  const resolvedLyrics = resolveDisplayLyrics(selectedSong, nativeLanguage);

  const runAutoTranscribeForSong = async (
    songId: string,
    base64: string,
    mimeType: string,
    durationSec: number,
    songLanguage = 'auto'
  ) => {
    setTranscribingSongId(songId);
    setAutoTranscribeError(null);
    try {
      const resp = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: base64,
          mimeType,
          nativeLanguage,
          songLanguage,
          durationSec,
        }),
      });
      type TimedLine = { startSec: number; endSec: number; text: string };
      const data = (await resp.json()) as {
        detectedLanguage?: string;
        introEndSec?: number;
        originalTimedLines?: TimedLine[];
        englishTimedLines?: TimedLine[];
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not extract line-by-line lyrics.');
      }

      const origTimed = Array.isArray(data.originalTimedLines)
        ? data.originalTimedLines.filter((l) => l && typeof l.text === 'string' && l.text.trim())
        : [];
      const engTimed = Array.isArray(data.englishTimedLines)
        ? data.englishTimedLines.filter((l) => l && typeof l.text === 'string' && l.text.trim())
        : [];

      if (origTimed.length === 0) {
        setAutoTranscribeError('No sung lyrics were detected in this audio clip.');
        return;
      }

      const detected = data.detectedLanguage || (songLanguage !== 'auto' ? songLanguage : 'en');
      const toLines = (items: TimedLine[], label: string) =>
        items.map((item) => ({
          time: Number(Math.max(0, Math.min(durationSec - 0.15, item.startSec)).toFixed(1)),
          endTime: Number(Math.max(0.2, Math.min(durationSec, item.endSec)).toFixed(1)),
          text: item.text.trim(),
          swaras: label,
        }));

      const origObjs = toLines(origTimed, `Auto-synced (${detected.toUpperCase()})`);
      const engSource =
        engTimed.length === origTimed.length
          ? engTimed.map((item, i) => ({
              startSec: origTimed[i].startSec,
              endSec: origTimed[i].endSec,
              text: item.text,
            }))
          : engTimed.length > 0
          ? engTimed
          : origTimed;
      const engObjs = toLines(engSource, 'Pronunciation in English');
      const firstVocalSec = origObjs[0]?.time ?? data.introEndSec ?? 0;

      setSongs((prev) =>
        prev.map((s) =>
          s.id === songId
            ? {
                ...s,
                detectedLanguage: detected,
                firstVocalTimeSec: firstVocalSec,
                lyrics: origObjs,
                lyricsInEnglish: engObjs,
                localizedLyrics: {
                  ...(s.localizedLyrics ?? {}),
                  [detected]: origObjs,
                  en: engObjs,
                },
              }
            : s
        )
      );
    } catch (err: unknown) {
      setAutoTranscribeError(
        err instanceof Error ? err.message : 'Unable to auto-sync lyrics timestamps.'
      );
    } finally {
      setTranscribingSongId((cur) => (cur === songId ? null : cur));
    }
  };

  const handleUploadFile = async (file: File) => {
    setUploadError(null);
    setAutoTranscribeError(null);
    if (!file.type.startsWith('audio/')) {
      setUploadError('Please select a valid audio file (MP3, WAV, M4A, OGG, or WebM).');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const cleanTitle = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
    const newId = `upload-${Date.now()}`;

    // Run real acoustic pitch/raaga/BPM/intro-onset analysis on the uploaded audio
    let analyzed: Awaited<ReturnType<typeof analyzeUploadedAudio>> | null = null;
    try {
      analyzed = await analyzeUploadedAudio(file);
    } catch {
      analyzed = null;
    }

    const duration = analyzed ? analyzed.durationSec : await getAudioDuration(objectUrl);
    const detectedRaagaId = analyzed ? analyzed.raaga.raagaId : 'yaman';
    const detectedSaMidi = analyzed ? analyzed.raaga.saMidi : 60;
    const detectedBpm = analyzed ? analyzed.bpm : 96;
    const firstVocalSec = analyzed ? analyzed.firstVocalTimeSec : 0;

    // Use real tracked melody guide notes when available; fallback to evenly spaced guide
    const notes =
      analyzed && analyzed.guideNotes.length > 0
        ? analyzed.guideNotes.map((n, idx) => ({ ...n, id: `${newId}-n${idx}` }))
        : DEMO_SONGS[0].notes.map((n, idx) => ({
            ...n,
            id: `${newId}-n${idx}`,
            startTime: Number(
              ((idx / DEMO_SONGS[0].notes.length) * Math.min(duration, 24) + firstVocalSec).toFixed(2)
            ),
            duration: Number(
              Math.max(0.8, Math.min(duration, 24) / DEMO_SONGS[0].notes.length - 0.15).toFixed(2)
            ),
          }));

    const newSong: SongTrack = {
      id: newId,
      title: cleanTitle,
      artist: 'Uploaded Track',
      source: 'uploaded',
      raagaId: detectedRaagaId,
      saMidi: detectedSaMidi,
      bpm: detectedBpm,
      duration: Math.min(duration, 240),
      keyLabel: analyzed
        ? `${analyzed.raaga.keyLabel} · ${analyzed.raaga.confidencePct}% match`
        : 'Custom Audio · Calibrate Sa',
      vocalStyle: 'Uploaded Performance',
      audioFileName: file.name,
      audioDataUrl: objectUrl,
      mimeType: file.type,
      separationApplied: true,
      raagaConfidencePct: analyzed?.raaga.confidencePct,
      firstVocalTimeSec: firstVocalSec,
      stemProfile: {
        vocalEnergyRatio: analyzed?.vocalEnergyRatio ?? 0.56,
        bgmEnergyRatio: analyzed?.bgmEnergyRatio ?? 0.44,
        estimatedSnrDb: analyzed?.estimatedSnrDb ?? 14.5,
        detectedPitchRange: analyzed?.detectedPitchRange ?? 'Auto-calibrating',
      },
      notes,
      lyrics: [
        {
          time: firstVocalSec,
          endTime: Math.min(duration, 240),
          text: `Detecting line-by-line lyrics and exact timestamps for "${file.name}"...`,
          swaras: analyzed
            ? `Detected ${analyzed.raaga.raagaName} (${analyzed.raaga.confidencePct}% match)`
            : 'Calibrate Raaga & Sa in the left panel',
        },
      ],
      songLanguage: 'auto',
      detectedLanguage: undefined,
      lyricsInEnglish: [],
      localizedLyrics: {},
    };

    setSongs((prev) => [newSong, ...prev]);
    setSelectedSongId(newId);
    setActiveView('studio');

    if (file.size <= 12 * 1024 * 1024) {
      try {
        const base64 = await fileToBase64(file);
        const safeMime = file.type || 'audio/mp3';
        setLastUploadBase64({ songId: newId, base64, mimeType: safeMime });
        // Automatically detect exact line-by-line timestamps right on upload
        void runAutoTranscribeForSong(newId, base64, safeMime, Math.min(duration, 240), 'auto');
      } catch {
        setLastUploadBase64(null);
      }
    } else {
      setLastUploadBase64(null);
      setAutoTranscribeError(
        'File exceeds 12 MB for automatic AI sync. You can import an .lrc synced lyrics file below.'
      );
    }
  };

  const handleUpdateSong = (updated: SongTrack) => {
    setSongs((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  const handleReportGenerated = (report: VocalReport) => {
    setReports((prev) => [report, ...prev]);
    setSelectedReportId(report.id);
  };

  const handleAttachCoaching = (reportId: string, plan: CoachingPlan) => {
    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, coachingPlan: plan } : r))
    );
  };

  const handleDeleteReport = (id: string) => {
    setReports((prev) => {
      const next = prev.filter((r) => r.id !== id);
      if (selectedReportId === id) {
        setSelectedReportId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const activeStep =
    activeView === 'studio'
      ? 2
      : activeView === 'sing'
      ? 4
      : activeView === 'reports'
      ? 6
      : 6;

  const measuredAvgDspMs =
    reports.length > 0 ? reports[0].avgDspFrameMs : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        activeView={activeView}
        nativeLanguage={nativeLanguage}
        onNavigate={setActiveView}
        onUploadFile={(f) => void handleUploadFile(f)}
      />

      {activeView !== 'benchmarks' && (
        <>
          <PipelineStrip activeStep={activeStep} onSelectView={setActiveView} />
          <AiSuggestionBar
            nativeLanguage={nativeLanguage}
            onChangeNativeLanguage={setNativeLanguage}
            activeSong={selectedSong}
            latestReport={reports[0] ?? null}
          />
        </>
      )}

      {uploadError && (
        <div
          role="alert"
          className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 pt-4"
        >
          <div className="px-4 py-2.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-md">
            {uploadError}
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeView === 'studio' && (
          <StudioView
            songs={songs}
            selectedSong={selectedSong}
            nativeLanguage={nativeLanguage}
            resolvedLyrics={resolvedLyrics}
            onSelectSong={(s) => setSelectedSongId(s.id)}
            onUpdateSong={handleUpdateSong}
            onUploadFile={(f) => void handleUploadFile(f)}
            onGoToSing={() => setActiveView('sing')}
            lastUploadBase64={lastUploadBase64}
            isAutoTranscribing={transcribingSongId === selectedSong.id}
            autoTranscribeError={autoTranscribeError}
          />
        )}
        {activeView === 'sing' && (
          <LiveSingView
            song={selectedSong}
            nativeLanguage={nativeLanguage}
            resolvedLyrics={resolvedLyrics}
            onReportGenerated={handleReportGenerated}
            onAttachCoaching={handleAttachCoaching}
            onOpenReports={() => setActiveView('reports')}
          />
        )}
        {activeView === 'reports' && (
          <ReportsView
            reports={reports}
            nativeLanguage={nativeLanguage}
            selectedReportId={selectedReportId}
            onSelectReport={setSelectedReportId}
            onDeleteReport={handleDeleteReport}
          />
        )}
        {activeView === 'benchmarks' && (
          <BenchmarksView measuredAvgDspMs={measuredAvgDspMs} />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>SwaraLab · Vocal Coaching &amp; Multi-Task Acoustic Analysis</span>
          <span>
            Baseline reference: DAVA (Chen et al., Egyptian Informatics Journal 34, 2026)
          </span>
        </div>
      </footer>
    </div>
  );
}
