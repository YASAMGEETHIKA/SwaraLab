import React, { useMemo, useState } from 'react';
import {
  Search,
  Printer,
  Download,
  Trash2,
  FileBarChart2,
} from 'lucide-react';
import { MistakeCategory, VocalContourPoint, VocalReport, VocalTechnique } from '../types/vocal';
import { getUiStrings } from '../data/i18n';
import { getMistakeUi, localizeMistake } from '../data/mistakeI18n';
import { DEMO_SONGS } from '../data/demoSongs';
import { generateDemoPerformanceFrames } from '../utils/mistakeAnalyzer';
import { VocalComparisonGraph } from './VocalComparisonGraph';

interface ReportsViewProps {
  reports: VocalReport[];
  nativeLanguage: string;
  selectedReportId: string | null;
  onSelectReport: (id: string) => void;
  onDeleteReport: (id: string) => void;
}

const TECHNIQUES: VocalTechnique[] = [
  'Straight',
  'Trill',
  'Vibrato',
  'Belt',
  'Breathy',
  'Fry',
];

const MISTAKE_CATEGORY_COLORS: Record<MistakeCategory, string> = {
  raaga: 'bg-rose-600',
  rhythm: 'bg-amber-500',
  tempo: 'bg-indigo-600',
  latency: 'bg-slate-600',
};

const MISTAKE_KEYS: MistakeCategory[] = ['raaga', 'rhythm', 'tempo', 'latency'];

export const ReportsView: React.FC<ReportsViewProps> = ({
  reports,
  nativeLanguage,
  selectedReportId,
  onSelectReport,
  onDeleteReport,
}) => {
  const ui = getUiStrings(nativeLanguage);
  const mUi = getMistakeUi(nativeLanguage);
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | 'microphone' | 'demo-take'>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      const matchesMode = modeFilter === 'all' || r.mode === modeFilter;
      const matchesQuery =
        !q ||
        r.songTitle.toLowerCase().includes(q) ||
        r.raagaName.toLowerCase().includes(q);
      return matchesMode && matchesQuery;
    });
  }, [reports, search, modeFilter]);

  const activeReport =
    reports.find((r) => r.id === selectedReportId) ?? filtered[0] ?? null;

  const activeContour = useMemo<VocalContourPoint[]>(() => {
    if (!activeReport) return [];
    if (activeReport.vocalContour && activeReport.vocalContour.length >= 2) {
      return activeReport.vocalContour;
    }
    const matchingSong =
      DEMO_SONGS.find((s) => s.id === activeReport.songId) ?? DEMO_SONGS[0];
    const frames = generateDemoPerformanceFrames(matchingSong);
    const step = Math.max(1, Math.floor(frames.length / 96));
    const sampled: VocalContourPoint[] = [];
    for (let i = 0; i < frames.length; i += step) {
      const f = frames[i];
      sampled.push({
        time: f.time,
        targetMidi: f.targetMidi,
        userMidi: f.midi,
        targetSwara: f.targetSwara,
        centsError: f.centsError,
        inRaaga: f.inRaaga,
      });
    }
    return sampled;
  }, [activeReport]);

  const activeSaMidi = useMemo(() => {
    if (!activeReport) return 60;
    if (typeof activeReport.saMidi === 'number') return activeReport.saMidi;
    return DEMO_SONGS.find((s) => s.id === activeReport.songId)?.saMidi ?? 60;
  }, [activeReport]);

  const categorySummary = useMemo(() => {
    const empty: Record<MistakeCategory, { count: number; major: number; moderate: number; minor: number }> = {
      raaga: { count: 0, major: 0, moderate: 0, minor: 0 },
      rhythm: { count: 0, major: 0, moderate: 0, minor: 0 },
      tempo: { count: 0, major: 0, moderate: 0, minor: 0 },
      latency: { count: 0, major: 0, moderate: 0, minor: 0 },
    };
    if (!activeReport) return empty;
    for (const m of activeReport.mistakes) {
      const bucket = empty[m.category];
      if (!bucket) continue;
      bucket.count += 1;
      if (m.severity === 'major') bucket.major += 1;
      else if (m.severity === 'moderate') bucket.moderate += 1;
      else bucket.minor += 1;
    }
    return empty;
  }, [activeReport]);

  const handleExportJson = (r: VocalReport) => {
    const blob = new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `swaralab-report-${r.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-teal-800">
            Step 06 · Detailed User Performance Archive
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 mt-1">
            {ui.reportsTitle}
          </h1>
        </div>
        {activeReport && (
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => handleExportJson(activeReport)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              {mUi.exportJson}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-teal-800 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              {mUi.printReport}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <aside className="lg:col-span-4 bg-white rounded-lg border border-slate-200 no-print">
          <div className="p-4 border-b border-slate-100 space-y-3">
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={mUi.searchPlaceholder}
                aria-label="Search reports by song or raaga"
                className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              />
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['all', 'microphone', 'demo-take'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModeFilter(m)}
                  className={`flex-1 py-1 text-[11px] font-medium rounded cursor-pointer transition-colors ${
                    modeFilter === m
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {m === 'all' ? mUi.filterAll : m === 'microphone' ? mUi.filterMic : mUi.filterDemo}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No reports match your filter.
              </div>
            ) : (
              filtered.map((r) => {
                const isSelected = activeReport?.id === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onSelectReport(r.id);
                      setConfirmDeleteId(null);
                    }}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                      isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-sm font-semibold truncate ${
                          isSelected ? 'text-teal-900' : 'text-slate-900'
                        }`}
                      >
                        {r.songTitle}
                      </span>
                      <span className="font-mono text-sm font-semibold text-teal-800 tabular-nums shrink-0">
                        {r.overallScore}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-1.5 flex-wrap">
                      <span>{r.raagaName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(r.createdAt).toLocaleDateString()}</span>
                      <span aria-hidden="true">·</span>
                      <span>{r.mode === 'microphone' ? 'Mic' : 'Demo'}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Detailed Report */}
        <section className="lg:col-span-8 space-y-6">
          {!activeReport ? (
            <div className="bg-white rounded-lg border border-slate-200 p-12 text-center space-y-3">
              <FileBarChart2 className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                Select or generate a vocal report
              </h2>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Every singing session in Live Sing automatically saves a detailed per-song report
                here.
              </p>
            </div>
          ) : (
            <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
              {/* Report Title Bar */}
              <div className="px-6 py-5 border-b border-slate-100 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-500 flex items-center gap-2 flex-wrap">
                    <span>{activeReport.raagaName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{activeReport.bpm} BPM</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(activeReport.createdAt).toLocaleString()}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={
                        activeReport.mode === 'microphone'
                          ? 'font-medium text-teal-800'
                          : 'font-medium text-amber-800'
                      }
                    >
                      {activeReport.mode === 'microphone'
                        ? 'Real Microphone Recording (Browser DSP)'
                        : 'Simulated Demonstration (UI test, not experimental data)'}
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900 mt-1">
                    {activeReport.songTitle}
                  </h2>
                </div>

                <div className="no-print">
                  {confirmDeleteId === activeReport.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteReport(activeReport.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded cursor-pointer"
                      >
                        {mUi.confirmDelete}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        {mUi.cancelLabel}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activeReport.id)}
                      aria-label={`Delete report for ${activeReport.songTitle}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-slate-500 hover:text-rose-700 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      {mUi.deleteLabel}
                    </button>
                  )}
                </div>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-100 border-b border-slate-100">
                {[
                  { label: mUi.kpiOverall, val: `${activeReport.overallScore}/100` },
                  { label: mUi.kpiPitch, val: `${activeReport.pitchAccuracyPct}%` },
                  { label: mUi.kpiRaaga, val: `${activeReport.raagaAdherencePct}%` },
                  { label: mUi.kpiRhythm, val: `${activeReport.rhythmStabilityPct}%` },
                  { label: mUi.kpiAesthetic, val: activeReport.aestheticScore.toFixed(3) },
                  { label: mUi.kpiLatency, val: `${activeReport.avgLatencyMs} ms` },
                ].map((kpi) => (
                  <div key={kpi.label} className="px-4 py-4">
                    <div className="text-[11px] text-slate-500">{kpi.label}</div>
                    <div className="font-mono text-lg font-semibold text-slate-900 tabular-nums mt-0.5">
                      {kpi.val}
                    </div>
                  </div>
                ))}
              </div>
              <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-100 text-[11px] text-slate-600">
                Evaluation note: Pitch accuracy here uses a <strong>±50¢ tolerance</strong> (not Paper 16 Top-3 class accuracy).
                Technique breakdown uses live <strong>heuristic DSP cues</strong> (not the trained VocalSet neural Macro-F1).
                Frame match: <span className="font-mono tabular-nums">{activeReport.techniqueMacroF1Proxy}%</span>.
              </div>

              {/* Reference Uploaded Song vs User Singing Vocal Graph */}
              <div className="p-6 border-b border-slate-100">
                <VocalComparisonGraph
                  title={ui.vocalGraphTitle}
                  contour={activeContour}
                  durationSec={activeReport.durationSec}
                  saMidi={activeSaMidi}
                  labels={{
                    refSong: mUi.refSongLabel,
                    userSinging: mUi.userSingingLabel,
                    mistakeZone: mUi.mistakeZoneLabel,
                    unitNotes: mUi.unitNotes,
                    unitHz: mUi.unitHz,
                    hoverHint: mUi.hoverHint,
                  }}
                />
              </div>

              {/* Mistake Category Breakdown & Swara Intonation Deviation */}
              <div className="p-6 border-b border-slate-100 space-y-5">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-3">
                    {ui.mistakeBreakdown}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {MISTAKE_KEYS.map((key) => {
                      const stat = categorySummary[key];
                      return (
                        <div
                          key={key}
                          className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-md space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-600">
                              {mUi.categories[key]}
                            </span>
                            <span className={`w-2 h-2 rounded-full ${MISTAKE_CATEGORY_COLORS[key]}`} aria-hidden="true" />
                          </div>
                          <div className="font-mono text-xl font-semibold text-slate-900 tabular-nums">
                            {stat.count}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                            {stat.count === 0
                              ? mUi.cleanLabel
                              : `${stat.major} ${mUi.majShort} · ${stat.moderate} ${mUi.modShort} · ${stat.minor} ${mUi.minShort}`}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Diverging Swara Intonation Deviation (cents) */}
                {activeReport.swaraDeviations.length > 0 && (
                  <div data-testid="swara-cents-chart">
                    <div className="flex items-center justify-between mb-2.5 flex-wrap gap-2">
                      <h3 className="text-xs font-semibold text-slate-900">
                        {mUi.swaraDeviationTitle}
                      </h3>
                      <span className="text-[11px] font-mono text-slate-500">
                        {mUi.swaraAxisHint}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {activeReport.swaraDeviations.map((s, idx) => {
                        const cents = Math.max(-100, Math.min(100, s.avgCentsError ?? 0));
                        const halfPct = (Math.abs(cents) / 100) * 50;
                        const isSharp = cents >= 0;
                        const barColor =
                          Math.abs(cents) <= 25
                            ? 'bg-emerald-600'
                            : Math.abs(cents) <= 50
                            ? 'bg-amber-500'
                            : 'bg-rose-600';
                        return (
                          <div key={`${s.swara}-${idx}`} className="grid grid-cols-12 items-center gap-3 text-xs">
                            <span className="col-span-3 sm:col-span-2 text-slate-700 font-mono truncate">
                              {s.swara}
                            </span>
                            <div className="col-span-7 sm:col-span-8 relative h-3 bg-slate-100 rounded-sm overflow-hidden">
                              <div
                                aria-hidden="true"
                                className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-400"
                              />
                              <div
                                className={`absolute top-0.5 bottom-0.5 rounded-[1px] ${barColor}`}
                                style={
                                  isSharp
                                    ? { left: '50%', width: `${halfPct}%` }
                                    : { left: `${50 - halfPct}%`, width: `${halfPct}%` }
                                }
                              />
                            </div>
                            <span className="col-span-2 text-right font-mono text-[11px] text-slate-700 tabular-nums">
                              {cents > 0 ? `+${Math.round(cents)}¢` : `${Math.round(cents)}¢`}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Visualizations Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 border-b border-slate-100">
                {/* Phrase Accuracy Bar Chart (SVG) */}
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-3">
                    {mUi.phraseAccuracyTitle}
                  </h3>
                  <svg
                    viewBox="0 0 360 170"
                    className="w-full h-auto"
                    role="img"
                    aria-label="Bar chart showing pitch accuracy percentage for each phrase"
                  >
                    {[0, 50, 100].map((v) => {
                      const y = 135 - (v / 100) * 110;
                      return (
                        <g key={v}>
                          <line x1={28} y1={y} x2={350} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                          <text x={2} y={y + 3} fontSize="9" fill="#64748B" fontFamily="JetBrains Mono">
                            {v}
                          </text>
                        </g>
                      );
                    })}
                    {activeReport.phraseTimeline.map((p, idx) => {
                      const count = Math.max(1, activeReport.phraseTimeline.length);
                      const slot = 318 / count;
                      const barW = Math.max(8, slot - 8);
                      const x = 32 + idx * slot;
                      const h = (p.pitchAccuracy / 100) * 110;
                      const color =
                        p.pitchAccuracy >= 80
                          ? '#0F766E'
                          : p.pitchAccuracy >= 55
                          ? '#D97706'
                          : '#DC2626';
                      return (
                        <g key={idx}>
                          <rect x={x} y={135 - h} width={barW} height={Math.max(2, h)} rx="2" fill={color} />
                          <text
                            x={x + barW / 2}
                            y={150}
                            fontSize="8"
                            textAnchor="middle"
                            fill="#475569"
                            fontFamily="JetBrains Mono"
                          >
                            {p.label.split(' ')[0]}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Technique Distribution (6 VocalSet Classes) */}
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 mb-3">
                    {mUi.techniqueDistTitle} ({activeReport.dominantTechnique} {mUi.dominantLabel})
                  </h3>
                  <div className="space-y-2.5">
                    {TECHNIQUES.map((t) => {
                      const pct = activeReport.techniqueDistribution[t];
                      return (
                        <div key={t} className="flex items-center gap-3 text-xs">
                          <span className="w-16 text-slate-600 shrink-0">{t}</span>
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-teal-700 rounded-full"
                              style={{ width: `${Math.min(100, pct)}%` }}
                            />
                          </div>
                          <span className="w-12 text-right font-mono text-slate-700 tabular-nums shrink-0">
                            {pct.toFixed(1)}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-3 font-mono tabular-nums">
                    DSP frame: {activeReport.avgDspFrameMs} ms · RTF {activeReport.realTimeFactor}
                  </p>
                </div>
              </div>

              {/* Mistake Log Table */}
              <div className="p-6 border-b border-slate-100">
                <h3 className="text-xs font-semibold text-slate-900 mb-3">
                  {mUi.mistakesTableTitle} ({activeReport.mistakes.length})
                </h3>
                {activeReport.mistakes.length === 0 ? (
                  <p className="text-xs text-emerald-700">{mUi.noMistakesRecorded}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table
                      data-testid="report-mistakes-table"
                      className="w-full text-left border-collapse text-xs"
                    >
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 pr-3 font-medium whitespace-nowrap">{mUi.colTime}</th>
                          <th className="py-2 pr-3 font-medium whitespace-nowrap">{mUi.colCategory}</th>
                          <th className="py-2 pr-3 font-medium whitespace-nowrap">{mUi.colPhrase}</th>
                          <th className="py-2 pr-3 font-medium whitespace-nowrap">{mUi.colDeviation}</th>
                          <th className="py-2 font-medium">{mUi.colTip}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeReport.mistakes.map((m) => {
                          const loc = localizeMistake(m, nativeLanguage);
                          return (
                            <tr key={m.id}>
                              <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                                {m.timestamp.toFixed(1)}s
                              </td>
                              <td className="py-2.5 pr-3 font-medium text-slate-800 whitespace-nowrap">
                                {mUi.categories[m.category]}
                              </td>
                              <td className="py-2.5 pr-3 text-slate-700 whitespace-nowrap">
                                {loc.lyric}
                              </td>
                              <td className="py-2.5 pr-3 font-mono tabular-nums text-rose-700 whitespace-nowrap">
                                {loc.deviationText}
                              </td>
                              <td className="py-2.5 text-slate-600">{loc.correctionTip}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Saved AI Coaching Guide (if generated) */}
              {activeReport.coachingPlan && (
                <div className="p-6 bg-slate-50 space-y-2 text-xs">
                  <h3 className="font-semibold text-slate-900">{mUi.savedAiSummary}</h3>
                  <p className="text-slate-700 leading-relaxed">
                    {activeReport.coachingPlan.summary}
                  </p>
                  <p className="text-slate-600">
                    <strong>{mUi.priorityFocusLabel}:</strong> {activeReport.coachingPlan.priorityFocus}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
