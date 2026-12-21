import React from 'react';
import { ChevronRight } from 'lucide-react';
import { AppView } from '../types/vocal';

interface PipelineStripProps {
  activeStep: number; // 1..6
  onSelectView: (view: AppView) => void;
}

const STAGES: Array<{
  step: number;
  label: string;
  sub: string;
  view: AppView;
}> = [
  { step: 1, label: '01. Upload Song', sub: 'Audio or demo', view: 'studio' },
  { step: 2, label: '02. Separate', sub: 'BGM, vocals & lyrics', view: 'studio' },
  { step: 3, label: '03. User Singing', sub: 'Live mic or take', view: 'sing' },
  { step: 4, label: '04. Detect Mistakes', sub: 'Raaga, rhythm, tempo', view: 'sing' },
  { step: 5, label: '05. AI Correction', sub: 'Drills & audio cue', view: 'sing' },
  { step: 6, label: '06. Song Report', sub: 'Saved analytics', view: 'reports' },
];

export const PipelineStrip: React.FC<PipelineStripProps> = ({
  activeStep,
  onSelectView,
}) => {
  return (
    <div
      className="bg-white border-b border-slate-200 overflow-x-auto"
      role="region"
      aria-label="Vocal coaching pipeline"
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-2 min-w-[780px]">
        {STAGES.map((stage, idx) => {
          const isCurrent = stage.step === activeStep;
          const isDone = stage.step < activeStep;
          return (
            <React.Fragment key={stage.step}>
              <button
                type="button"
                onClick={() => onSelectView(stage.view)}
                className={`text-left px-3 py-1.5 rounded-md transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                  isCurrent
                    ? 'bg-teal-50 text-teal-900'
                    : isDone
                    ? 'text-slate-700 hover:bg-slate-50'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-800'
                }`}
              >
                <div
                  className={`text-xs font-semibold whitespace-nowrap ${
                    isCurrent ? 'text-teal-800' : ''
                  }`}
                >
                  {stage.label}
                </div>
                <div className="text-[11px] text-slate-500 whitespace-nowrap">
                  {stage.sub}
                </div>
              </button>
              {idx < STAGES.length - 1 && (
                <ChevronRight
                  className="w-3.5 h-3.5 text-slate-300 shrink-0"
                  aria-hidden="true"
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
