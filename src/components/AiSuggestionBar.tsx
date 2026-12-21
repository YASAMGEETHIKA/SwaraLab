import React, { useState } from 'react';
import { Globe, Search, Sparkles, Loader2, X, Volume2 } from 'lucide-react';
import { AiSuggestionResponse, SongTrack, VocalReport } from '../types/vocal';
import { SUPPORTED_LANGUAGES, getLanguageName, getUiStrings } from '../data/i18n';
import { getRaagaById } from '../utils/musicTheory';

interface AiSuggestionBarProps {
  nativeLanguage: string;
  onChangeNativeLanguage: (code: string) => void;
  activeSong: SongTrack;
  latestReport: VocalReport | null;
}

const QUICK_PROMPTS = [
  'How do I fix flat Ga?',
  'How to stay steady on tempo?',
  'Tips for smoother vibrato?',
];

export const AiSuggestionBar: React.FC<AiSuggestionBarProps> = ({
  nativeLanguage,
  onChangeNativeLanguage,
  activeSong,
  latestReport,
}) => {
  const [query, setQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiSuggestionResponse | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const ui = getUiStrings(nativeLanguage);
  const raaga = getRaagaById(activeSong.raagaId);

  const handleAsk = async (questionOverride?: string) => {
    const q = (questionOverride ?? query).trim();
    if (q.length < 2) return;
    if (questionOverride) setQuery(questionOverride);

    setIsLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/ask-coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q,
          nativeLanguage,
          nativeLanguageName: getLanguageName(nativeLanguage),
          songTitle: activeSong.title,
          raagaName: raaga.name,
          bpm: activeSong.bpm,
          mistakes: latestReport?.mistakes.slice(0, 6) ?? [],
        }),
      });
      const data = (await resp.json()) as AiSuggestionResponse & { error?: string };
      if (!resp.ok) {
        throw new Error(data.error || 'Could not reach AI vocal coach.');
      }
      setResult(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to fetch AI suggestion.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSpeak = async () => {
    if (!result) return;
    setIsSpeaking(true);
    try {
      const resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: `${result.answer} ${result.practiceStep}` }),
      });
      const data = (await resp.json()) as { audioBase64?: string; mimeType?: string };
      if (resp.ok && data.audioBase64) {
        const audio = new Audio(
          `data:${data.mimeType ?? 'audio/wav'};base64,${data.audioBase64}`
        );
        audio.onended = () => setIsSpeaking(false);
        await audio.play();
      } else {
        setIsSpeaking(false);
      }
    } catch {
      setIsSpeaking(false);
    }
  };

  return (
    <div className="bg-slate-50 border-b border-slate-200 no-print">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-3 space-y-2.5">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          {/* AI Singing Suggestion Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAsk();
            }}
            className="flex-1 flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={ui.aiSearchPlaceholder}
                aria-label="Ask AI for singing suggestions"
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
              />
            </div>
            <button
              type="submit"
              disabled={isLoading || query.trim().length < 2}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {ui.aiSearchButton}
            </button>
          </form>

          {/* Native Language Selector */}
          <div className="flex items-center gap-2 shrink-0">
            <Globe className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            <label
              htmlFor="native-language-select"
              className="text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              {ui.nativeLanguageLabel}:
            </label>
            <select
              id="native-language-select"
              value={nativeLanguage}
              onChange={(e) => onChangeNativeLanguage(e.target.value)}
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-300 rounded-md text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel} ({lang.label})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Singing Suggestion Prompts */}
        {!result && !error && (
          <div className="flex items-center gap-2 flex-wrap text-[11px]">
            <span className="text-slate-500">Try asking:</span>
            {QUICK_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => void handleAsk(p)}
                className="text-teal-800 hover:underline font-medium cursor-pointer"
              >
                {p}
              </button>
            ))}
          </div>
        )}

        {/* Error feedback */}
        {error && (
          <div
            role="alert"
            className="px-3 py-2 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-md flex items-center justify-between gap-2"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="text-rose-700 hover:text-rose-900 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* AI Suggestion Answer Card */}
        {result && (
          <div
            data-testid="ai-suggestion-result"
            className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5 text-xs"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-teal-800">
                  {result.focusArea} · Answered in {result.answeredInLanguage}
                </div>
                <div className="text-sm font-semibold text-slate-900">
                  “{result.question}”
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={isSpeaking}
                  onClick={() => void handleSpeak()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded cursor-pointer disabled:opacity-50"
                >
                  <Volume2 className="w-3 h-3" aria-hidden="true" />
                  {isSpeaking ? 'Speaking...' : 'Listen'}
                </button>
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  aria-label="Dismiss AI suggestion"
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
            <p className="text-slate-700 leading-relaxed">{result.answer}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <span className="font-semibold text-slate-900">Immediate fix: </span>
                <span className="text-slate-600">{result.practiceStep}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-900">Suggested drill: </span>
                <span className="text-slate-600">{result.suggestedDrill}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
