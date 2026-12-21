import React, { useMemo, useState } from 'react';
import { VocalContourPoint } from '../types/vocal';
import { midiToFreq, midiToNoteName, midiToSwara } from '../utils/musicTheory';

interface VocalComparisonGraphProps {
  title: string;
  contour: VocalContourPoint[];
  durationSec: number;
  saMidi: number;
  labels?: {
    refSong: string;
    userSinging: string;
    mistakeZone: string;
    unitNotes: string;
    unitHz: string;
    hoverHint: string;
  };
}

export const VocalComparisonGraph: React.FC<VocalComparisonGraphProps> = ({
  title,
  contour,
  durationSec,
  saMidi,
  labels,
}) => {
  const [unit, setUnit] = useState<'note' | 'hz'>('note');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const bounds = useMemo(() => {
    const vals: number[] = [];
    for (const p of contour) {
      if (p.targetMidi !== null) vals.push(unit === 'hz' ? midiToFreq(p.targetMidi) : p.targetMidi);
      if (p.userMidi !== null) vals.push(unit === 'hz' ? midiToFreq(p.userMidi) : p.userMidi);
    }
    if (vals.length === 0) {
      return unit === 'hz' ? { min: 220, max: 560 } : { min: saMidi - 2, max: saMidi + 14 };
    }
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pad = unit === 'hz' ? 28 : 2;
    return { min: min - pad, max: max + pad };
  }, [contour, unit, saMidi]);

  const width = 760;
  const height = 240;
  const padL = 56;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const safeDur = Math.max(1, durationSec);
  const xFor = (t: number) => padL + (Math.max(0, Math.min(safeDur, t)) / safeDur) * plotW;
  const yFor = (val: number) =>
    padT + (1 - (val - bounds.min) / Math.max(1, bounds.max - bounds.min)) * plotH;

  // Build Reference Uploaded Song SVG path (continuous segments across targetMidi)
  const referencePath = useMemo(() => {
    let d = '';
    let penDown = false;
    for (const p of contour) {
      if (p.targetMidi === null) {
        penDown = false;
        continue;
      }
      const val = unit === 'hz' ? midiToFreq(p.targetMidi) : p.targetMidi;
      const x = xFor(p.time);
      const y = yFor(val);
      d += `${penDown ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)} `;
      penDown = true;
    }
    return d.trim();
  }, [contour, unit, bounds, safeDur]);

  // Build User Singing Song SVG path
  const userPath = useMemo(() => {
    let d = '';
    let penDown = false;
    for (const p of contour) {
      if (p.userMidi === null) {
        penDown = false;
        continue;
      }
      const val = unit === 'hz' ? midiToFreq(p.userMidi) : p.userMidi;
      const x = xFor(p.time);
      const y = yFor(val);
      d += `${penDown ? 'L' : 'M'} ${x.toFixed(1)} ${y.toFixed(1)} `;
      penDown = true;
    }
    return d.trim();
  }, [contour, unit, bounds, safeDur]);

  const yTicks = useMemo(() => {
    const steps = 4;
    const arr: Array<{ val: number; label: string }> = [];
    for (let i = 0; i <= steps; i++) {
      const val = bounds.min + ((bounds.max - bounds.min) * i) / steps;
      arr.push({
        val,
        label:
          unit === 'hz'
            ? `${Math.round(val)} Hz`
            : `${midiToSwara(val, saMidi)} (${midiToNoteName(val)})`,
      });
    }
    return arr;
  }, [bounds, unit, saMidi]);

  const hovered = hoveredIdx !== null ? contour[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-xs font-semibold text-slate-900">{title}</h3>
          <div className="flex items-center gap-4 text-[11px] text-slate-600 mt-1 flex-wrap">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-0.5 bg-teal-400" aria-hidden="true" />
              {labels?.refSong ?? 'Reference Song'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3.5 h-0.5 bg-amber-400" aria-hidden="true" />
              {labels?.userSinging ?? 'User Singing'}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-rose-500" aria-hidden="true" />
              {labels?.mistakeZone ?? 'Mistake Zone (>45¢ / off-raaga)'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => setUnit('note')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
              unit === 'note' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            {labels?.unitNotes ?? 'Notes / Swaras'}
          </button>
          <button
            type="button"
            onClick={() => setUnit('hz')}
            className={`px-2.5 py-1 text-[11px] font-medium rounded cursor-pointer ${
              unit === 'hz' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            {labels?.unitHz ?? 'Frequency (Hz)'}
          </button>
        </div>
      </div>

      <div className="bg-[#0B1220] rounded-lg p-3 overflow-hidden">
        <svg
          data-testid="vocal-comparison-graph"
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto block"
          role="img"
          aria-label="Vocal contour graph comparing reference uploaded song melody against user singing pitch"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {/* Horizontal guides */}
          {yTicks.map((t, i) => {
            const y = yFor(t.val);
            return (
              <g key={i}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="rgba(148,163,184,0.14)"
                  strokeWidth="1"
                />
                <text
                  x={6}
                  y={y + 3}
                  fontSize="9"
                  fill="#94A3B8"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {t.label}
                </text>
              </g>
            );
          })}

          {/* Mistake error bands connecting reference vs user whenever deviation > 45¢ */}
          {contour.map((p, idx) => {
            if (p.targetMidi === null || p.userMidi === null) return null;
            const isMistake = !p.inRaaga || Math.abs(p.centsError ?? 0) > 45;
            if (!isMistake) return null;
            const x = xFor(p.time);
            const y1 = yFor(unit === 'hz' ? midiToFreq(p.targetMidi) : p.targetMidi);
            const y2 = yFor(unit === 'hz' ? midiToFreq(p.userMidi) : p.userMidi);
            return (
              <line
                key={`err-${idx}`}
                x1={x}
                y1={y1}
                x2={x}
                y2={y2}
                stroke="rgba(239,68,68,0.45)"
                strokeWidth="3"
              />
            );
          })}

          {/* Reference Song curve */}
          {referencePath && (
            <path
              d={referencePath}
              fill="none"
              stroke="#2DD4BF"
              strokeWidth="2.5"
              strokeDasharray="6 3"
            />
          )}

          {/* User Singing curve */}
          {userPath && (
            <path
              d={userPath}
              fill="none"
              stroke="#FBBF24"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
          )}

          {/* Colored semantic point markers + interactive hover targets */}
          {contour.map((p, idx) => {
            const x = xFor(p.time);
            const hasUser = p.userMidi !== null;
            const yUser = hasUser
              ? yFor(unit === 'hz' ? midiToFreq(p.userMidi!) : p.userMidi!)
              : null;
            const isMistake = hasUser && (!p.inRaaga || Math.abs(p.centsError ?? 0) > 45);

            return (
              <g key={idx}>
                {hasUser && yUser !== null && (
                  <circle
                    cx={x}
                    cy={yUser}
                    r={hoveredIdx === idx ? 5 : isMistake ? 3.2 : 2}
                    fill={
                      isMistake
                        ? '#EF4444'
                        : Math.abs(p.centsError ?? 0) > 25
                        ? '#F59E0B'
                        : '#10B981'
                    }
                  />
                )}
                <rect
                  x={x - 5}
                  y={padT}
                  width={10}
                  height={plotH}
                  fill="transparent"
                  onMouseEnter={() => setHoveredIdx(idx)}
                />
              </g>
            );
          })}

          {/* Hover vertical line */}
          {hovered && (
            <line
              x1={xFor(hovered.time)}
              y1={padT}
              x2={xFor(hovered.time)}
              y2={height - padB}
              stroke="#F8FAFC"
              strokeWidth="1"
              strokeDasharray="2 2"
            />
          )}

          {/* Time axis */}
          {[0, 0.25, 0.5, 0.75, 1].map((r) => {
            const sec = r * safeDur;
            return (
              <text
                key={r}
                x={xFor(sec) - 8}
                y={height - 10}
                fontSize="9"
                fill="#94A3B8"
                fontFamily="JetBrains Mono, monospace"
              >
                {sec.toFixed(1)}s
              </text>
            );
          })}
        </svg>

        <div className="mt-2 min-h-[1rem] text-[11px] font-mono text-slate-300 tabular-nums">
          {hovered ? (
            <span>
              @{hovered.time.toFixed(2)}s · Ref:{' '}
              {hovered.targetMidi !== null
                ? `${midiToSwara(hovered.targetMidi, saMidi)} (${Math.round(
                    midiToFreq(hovered.targetMidi)
                  )} Hz)`
                : 'Rest'}{' '}
              · You:{' '}
              {hovered.userMidi !== null
                ? `${midiToSwara(hovered.userMidi, saMidi)} (${Math.round(
                    midiToFreq(hovered.userMidi)
                  )} Hz)`
                : 'Silent'}{' '}
              {hovered.centsError !== null
                ? `· Error: ${hovered.centsError > 0 ? '+' : ''}${hovered.centsError}¢${
                    !hovered.inRaaga ? ' (out of raaga)' : ''
                  }`
                : ''}
            </span>
          ) : (
            <span className="text-slate-400">
              {labels?.hoverHint ?? 'Hover anywhere across the vocal graph to inspect exact reference vs. sung frequency.'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
