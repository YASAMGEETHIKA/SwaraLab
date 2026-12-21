import React, { useState } from 'react';
import {
  ARCHITECTURE_UPGRADES,
  DAVA_LATENCY_BREAKDOWN,
  DAVA_PITCH_MATRIX,
  DAVA_TECHNIQUE_MATRIX,
  DAVAPRO_PITCH_MATRIX,
  DAVAPRO_TECHNIQUE_MATRIX,
  MODEL_COMPARISON_TABLE,
  NOISE_ROBUSTNESS_DATA,
  PITCH_LABELS,
  TECHNIQUE_LABELS,
} from '../data/benchmarks';

interface BenchmarksViewProps {
  measuredAvgDspMs: number | null;
}

interface ExperimentalEvalJson {
  model: string;
  checkpoint_epoch?: number | null;
  latency_ms_5s?: number | null;
  rtf_5s?: number | null;
  device?: string;
  test_clips?: number;
  clean_metrics: {
    technique_macro_f1: number;
    pitch_top1_acc?: number | null;
    pitch_top3_acc?: number | null;
    aesthetic_r2?: number | null;
    aesthetic_rmse?: number | null;
  };
  snr_robustness?: Array<{ condition: string; macro_f1: number }>;
}

const EXP_STORAGE_KEY = 'swaralab_experimental_eval_v1';

export const BenchmarksView: React.FC<BenchmarksViewProps> = ({
  measuredAvgDspMs,
}) => {
  const [matrixTask, setMatrixTask] = useState<'technique' | 'pitch'>('technique');
  const [matrixModel, setMatrixModel] = useState<'dava' | 'davapro'>('dava');
  const [hoveredCell, setHoveredCell] = useState<{
    row: string;
    col: string;
    val: number;
  } | null>(null);
  const [expResult, setExpResult] = useState<ExperimentalEvalJson | null>(() => {
    try {
      const saved = window.localStorage.getItem(EXP_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as ExperimentalEvalJson) : null;
    } catch {
      return null;
    }
  });
  const [importError, setImportError] = useState<string | null>(null);

  const handleImportEvalJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    try {
      const parsed = JSON.parse(await file.text()) as ExperimentalEvalJson;
      if (
        !parsed ||
        typeof parsed.model !== 'string' ||
        typeof parsed.clean_metrics?.technique_macro_f1 !== 'number'
      ) {
        throw new Error('Expected eval_summary.json output from training/evaluate.py.');
      }
      setExpResult(parsed);
      window.localStorage.setItem(EXP_STORAGE_KEY, JSON.stringify(parsed));
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'Invalid JSON file.');
    }
  };

  const handleClearExpResult = () => {
    setExpResult(null);
    window.localStorage.removeItem(EXP_STORAGE_KEY);
  };

  const labels = matrixTask === 'technique' ? TECHNIQUE_LABELS : PITCH_LABELS;
  const matrix =
    matrixTask === 'technique'
      ? matrixModel === 'dava'
        ? DAVA_TECHNIQUE_MATRIX
        : DAVAPRO_TECHNIQUE_MATRIX
      : matrixModel === 'dava'
      ? DAVA_PITCH_MATRIX
      : DAVAPRO_PITCH_MATRIX;

  const cellColor = (val: number, isDiag: boolean) => {
    const alpha = Math.max(0.06, Math.min(0.95, val));
    if (isDiag) {
      return `rgba(15, 118, 110, ${0.18 + alpha * 0.82})`;
    }
    if (val >= 0.08) {
      return `rgba(217, 119, 6, ${0.15 + val * 2.5})`;
    }
    return `rgba(148, 163, 184, ${val * 1.8})`;
  };

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header */}
      <div className="pb-6 border-b border-slate-200">
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-teal-800">
            Chen et al., Egyptian Informatics Journal 34 (2026) · 100997
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            DAVA Baseline vs. DAVA-Pro Upgrade
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Published benchmark metrics from your DAVA research paper compared directly against the
            proposed DAVA-Pro architectural upgrade target and live browser DSP latency. Note: DAVA-Pro
            benchmark figures are projected design targets prior to full GPU retraining on VocalSet;
            in-browser YIN pitch tracking runs live at ~2–5 ms per frame.
          </p>
        </div>
      </div>

      {/* 3-Category Honest Benchmark Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4" aria-label="Benchmark result categories">
        <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            1 · Published Research Baseline
          </div>
          <div className="text-sm font-semibold text-slate-900">DAVA (Chen et al., 2026)</div>
          <div className="text-xs font-mono text-slate-700 tabular-nums space-y-0.5">
            <div>Macro-F1: 92.96% ± 0.45%</div>
            <div>Pitch Top-3: 88.47% ± 0.32%</div>
            <div>Aesthetic R²: 0.846 · Latency: 47.2 ms</div>
          </div>
          <p className="text-[11px] text-slate-500">
            Verified numbers taken directly from the attached research paper (VocalSet).
          </p>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">
              2 · Your Experimental Results
            </span>
            {expResult && (
              <button
                type="button"
                onClick={handleClearExpResult}
                className="text-[11px] text-slate-500 hover:text-rose-700 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          {expResult ? (
            <>
              <div className="text-sm font-semibold text-slate-900">
                {expResult.model.toUpperCase()} ({expResult.device ?? 'GPU'})
              </div>
              <div className="text-xs font-mono text-slate-800 tabular-nums space-y-0.5">
                <div>Macro-F1: {expResult.clean_metrics.technique_macro_f1.toFixed(2)}%</div>
                <div>
                  Pitch Top-3:{' '}
                  {expResult.clean_metrics.pitch_top3_acc != null
                    ? `${expResult.clean_metrics.pitch_top3_acc.toFixed(2)}%`
                    : '—'}
                </div>
                <div>
                  Aesthetic R²:{' '}
                  {expResult.clean_metrics.aesthetic_r2 != null
                    ? expResult.clean_metrics.aesthetic_r2.toFixed(3)
                    : '—'}{' '}
                  · Latency: {expResult.latency_ms_5s != null ? `${expResult.latency_ms_5s} ms` : '—'}
                </div>
              </div>
              <p className="text-[11px] text-emerald-700">
                Imported from real training/evaluate.py output ({expResult.test_clips ?? '?'} test clips).
              </p>
            </>
          ) : (
            <>
              <div className="text-sm font-semibold text-slate-900">Not yet evaluated on VocalSet</div>
              <p className="text-[11px] text-slate-600 leading-relaxed">
                Run <code>training/SwaraLab_DAVA_Colab.ipynb</code> on a Colab T4 GPU and import the
                exported <code>eval_summary.json</code> here to show real measured results.
              </p>
              <label className="inline-flex items-center px-3 py-1.5 text-[11px] font-semibold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded cursor-pointer mt-1">
                Import eval_summary.json
                <input
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={handleImportEvalJson}
                />
              </label>
              {importError && <p className="text-[11px] text-rose-700">{importError}</p>}
            </>
          )}
        </div>

        <div className="bg-teal-50/50 rounded-lg border border-teal-200 p-5 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-teal-800">
            3 · Proposed Target Results
          </div>
          <div className="text-sm font-semibold text-slate-900">DAVA-Pro (Design Target Only)</div>
          <div className="text-xs font-mono text-teal-900 tabular-nums space-y-0.5">
            <div>Target Macro-F1: 96.42% (unverified)</div>
            <div>Target Pitch Top-3: 94.18% (unverified)</div>
            <div>Target R²: 0.903 · Target Latency: 14.8 ms</div>
          </div>
          <p className="text-[11px] text-slate-600">
            Projected architectural goals — <strong>never</strong> claim these as achieved accuracy.
          </p>
        </div>
      </section>

      {/* Honest Methodology Notes */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg px-5 py-3.5 text-xs text-slate-700 space-y-1">
        <p className="font-semibold text-slate-900">Methodology Distinctions (For Project Review)</p>
        <p>
          Browser <strong>±50¢ pitch accuracy</strong> is not equivalent to Paper 16 <strong>Top-3 pitch class accuracy</strong>;
          live frame match is not dataset <strong>Macro-F1</strong> (calculated via <code>scikit-learn</code> in <code>training/evaluate.py</code>);
          live mic technique labels use heuristic DSP cues, and stem faders use non-neural Web Audio filtering.
        </p>
      </div>

      {/* Core Metric Comparison Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Technique Macro-F1',
            paper: '92.96%',
            target: '96.42%',
            delta: '+3.46 pp projected',
            note: '±0.45% published on VocalSet',
          },
          {
            label: 'Pitch Top-3 Accuracy',
            paper: '88.47%',
            target: '94.18%',
            delta: '+5.71 pp projected',
            note: '±0.32% published · 9 pitch classes',
          },
          {
            label: 'Aesthetic Scoring R²',
            paper: '0.846',
            target: '0.903',
            delta: '+0.057 projected',
            note: '±0.012 published · 0–1 scale',
          },
          {
            label: '5s Clip Latency (T4 GPU)',
            paper: '47.2 ms',
            target: '14.8 ms',
            delta: '3.19× faster projected',
            note:
              measuredAvgDspMs !== null
                ? `Live browser DSP: ${measuredAvgDspMs.toFixed(2)} ms/frame`
                : 'RTF 0.0094 published (28 ms FP16)',
          },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-lg border border-slate-200 p-5 space-y-2"
          >
            <div className="text-xs font-medium text-slate-500">{card.label}</div>
            <div className="flex items-baseline gap-2.5">
              <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {card.target}
              </span>
              <span className="font-mono text-xs text-slate-400 line-through tabular-nums">
                {card.paper}
              </span>
            </div>
            <div className="text-xs font-semibold text-teal-800">{card.delta}</div>
            <div className="text-[11px] text-slate-500">{card.note}</div>
          </div>
        ))}
      </div>

      {/* 2-Column: Interactive Confusion Matrix & Noise Robustness */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Confusion Matrix */}
        <section className="lg:col-span-6 bg-white rounded-lg border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Normalized Confusion Matrix
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {matrixModel === 'dava'
                  ? 'Exact published values (Figs. 11–12, Chen et al. 2026)'
                  : 'Projected target matrix after Harmonic-CQT + Focal Loss'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                {(['technique', 'pitch'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setMatrixTask(t)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded capitalize cursor-pointer ${
                      matrixTask === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
                <button
                  type="button"
                  onClick={() => setMatrixModel('dava')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                    matrixModel === 'dava' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  DAVA
                </button>
                <button
                  type="button"
                  onClick={() => setMatrixModel('davapro')}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
                    matrixModel === 'davapro'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  DAVA-Pro
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[10px] font-mono tabular-nums">
              <thead>
                <tr>
                  <th className="p-1 text-left text-slate-400 font-normal">T \ P</th>
                  {labels.map((l) => (
                    <th key={l} className="p-1 text-center text-slate-600 font-medium">
                      {l.slice(0, 4)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrix.map((rowVals, rIdx) => (
                  <tr key={labels[rIdx]}>
                    <th className="p-1 pr-2 text-left text-slate-600 font-medium whitespace-nowrap">
                      {labels[rIdx].slice(0, 5)}
                    </th>
                    {rowVals.map((val, cIdx) => {
                      const isDiag = rIdx === cIdx;
                      const highContrast = isDiag && val >= 0.55;
                      return (
                        <td
                          key={cIdx}
                          onMouseEnter={() =>
                            setHoveredCell({ row: labels[rIdx], col: labels[cIdx], val })
                          }
                          onMouseLeave={() => setHoveredCell(null)}
                          style={{ backgroundColor: cellColor(val, isDiag) }}
                          className={`p-1.5 text-center border border-white transition-opacity ${
                            highContrast ? 'text-white font-semibold' : 'text-slate-800'
                          }`}
                        >
                          {val.toFixed(2)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="text-[11px] text-slate-500 h-4 font-mono">
            {hoveredCell
              ? `True: ${hoveredCell.row} → Predicted: ${hoveredCell.col} (${Math.round(
                  hoveredCell.val * 100
                )}%)`
              : 'Hover any cell to inspect exact true vs. predicted ratio.'}
          </div>
        </section>

        {/* Noise Robustness (DAMP Dataset Table 13) */}
        <section className="lg:col-span-6 bg-white rounded-lg border border-slate-200 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Cross-Domain DAMP Noise Robustness (Macro-F1 %)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Amateur mobile recordings under additive noise (Table 13 published vs. DAVA-Pro target)
            </p>
          </div>

          <svg
            viewBox="0 0 480 230"
            className="w-full h-auto"
            role="img"
            aria-label="Line chart comparing F1 score across clean and noisy DAMP conditions"
          >
            {[50, 65, 80, 95].map((tick) => {
              const y = 185 - ((tick - 45) / 55) * 155;
              return (
                <g key={tick}>
                  <line x1={42} y1={y} x2={460} y2={y} stroke="#E2E8F0" strokeWidth="1" />
                  <text x={8} y={y + 3} fontSize="10" fill="#64748B" fontFamily="JetBrains Mono">
                    {tick}%
                  </text>
                </g>
              );
            })}

            {(() => {
              const xFor = (i: number) => 60 + i * 95;
              const yFor = (val: number) => 185 - ((val - 45) / 55) * 155;
              const buildPath = (key: 'kong' | 'xie' | 'dava' | 'davaPro') =>
                NOISE_ROBUSTNESS_DATA.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xFor(i)} ${yFor(d[key])}`).join(' ');

              return (
                <>
                  <path d={buildPath('xie')} fill="none" stroke="#CBD5E1" strokeWidth="2" />
                  <path d={buildPath('kong')} fill="none" stroke="#94A3B8" strokeWidth="2" />
                  <path d={buildPath('dava')} fill="none" stroke="#1E293B" strokeWidth="2.5" />
                  <path
                    d={buildPath('davaPro')}
                    fill="none"
                    stroke="#0F766E"
                    strokeWidth="2.5"
                    strokeDasharray="5 3"
                  />

                  {NOISE_ROBUSTNESS_DATA.map((d, i) => (
                    <g key={d.condition}>
                      <circle cx={xFor(i)} cy={yFor(d.dava)} r="3.5" fill="#1E293B" />
                      <circle cx={xFor(i)} cy={yFor(d.davaPro)} r="3.5" fill="#0F766E" />
                      <text
                        x={xFor(i)}
                        y={208}
                        fontSize="9"
                        textAnchor="middle"
                        fill="#475569"
                        fontFamily="DM Sans"
                      >
                        {d.condition.replace('DAMP ', '').replace('VocalSet ', 'VS ')}
                      </text>
                    </g>
                  ))}
                </>
              );
            })()}
          </svg>

          <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-teal-700" aria-hidden="true" />
              DAVA-Pro (Target)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-slate-800" aria-hidden="true" />
              DAVA (Paper)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-slate-400" aria-hidden="true" />
              Kong et al.
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-slate-300" aria-hidden="true" />
              Xie et al.
            </span>
          </div>
        </section>
      </div>

      {/* Latency Breakdown (Table 12) + 4 Architectural Upgrades */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white rounded-lg border border-slate-200 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Per-Module Latency Breakdown (5s Clip)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Published DAVA (47.2 ms total) vs. DAVA-Pro target (14.8 ms total)
            </p>
          </div>
          <div className="space-y-4">
            {DAVA_LATENCY_BREAKDOWN.map((row) => (
              <div key={row.module} className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-slate-800">{row.module}</span>
                  <span className="font-mono tabular-nums text-slate-600 shrink-0">
                    {row.davaMs} → <strong className="text-teal-800">{row.davaProMs} ms</strong>
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-slate-400 rounded-full"
                      style={{ width: `${(row.davaMs / 20) * 100}%` }}
                    />
                  </div>
                  <div className="w-full h-2 bg-teal-50 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-700 rounded-full"
                      style={{ width: `${(row.davaProMs / 20) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-7 bg-white rounded-lg border border-slate-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">
            How DAVA-Pro Improves Accuracy &amp; Real-Time Latency
          </h2>
          <div className="divide-y divide-slate-100">
            {ARCHITECTURE_UPGRADES.map((u) => (
              <div key={u.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{u.title}</h3>
                  <span className="text-[11px] font-mono text-teal-800">{u.impact}</span>
                </div>
                <p className="text-xs text-slate-500">
                  <strong>Limitation in DAVA:</strong> {u.problem}
                </p>
                <p className="text-xs text-slate-700">
                  <strong>Upgrade:</strong> {u.upgrade}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Full Literature Comparison Table (Table 7) */}
      <section className="bg-white rounded-lg border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-sm font-semibold text-slate-900">
            Comparison Against Prior Research Baselines (Table 7)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-3 px-4 font-semibold">Method</th>
                <th className="py-3 px-4 font-semibold">Architecture</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Macro-F1</th>
                <th className="py-3 px-4 font-semibold text-right">Pitch Top-3</th>
                <th className="py-3 px-4 font-semibold text-right">Aesthetic R²</th>
                <th className="py-3 px-4 font-semibold text-right">5s Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {MODEL_COMPARISON_TABLE.map((row) => {
                const isPaper = row.source === 'paper';
                const isProjected = row.source === 'projected';
                return (
                  <tr
                    key={row.model}
                    className={
                      isProjected
                        ? 'bg-teal-50/60 font-medium'
                        : isPaper
                        ? 'bg-slate-50/80 font-medium'
                        : ''
                    }
                  >
                    <td className="py-3 px-4 text-slate-900 whitespace-nowrap">
                      {row.model}
                    </td>
                    <td className="py-3 px-4 text-slate-600 min-w-[200px]">
                      {row.architecture}
                    </td>
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                      {row.source === 'projected'
                        ? 'Projected Target'
                        : row.source === 'paper'
                        ? 'Published (Paper)'
                        : `Published (${row.year})`}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {row.techniqueF1.toFixed(2)}%
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {row.pitchTop3 !== null ? `${row.pitchTop3.toFixed(2)}%` : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {row.aestheticR2 !== null ? row.aestheticR2.toFixed(3) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {row.latencyMs5s !== null ? `${row.latencyMs5s.toFixed(1)} ms` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
