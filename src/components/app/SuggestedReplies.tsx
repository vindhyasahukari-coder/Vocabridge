"use client";

import { Lightbulb, Keyboard } from "lucide-react";

interface Props {
  suggestions: string[];
  onSelect: (s: string) => void;
  onTypeOwn?: () => void;
  demoMode: boolean;
}

export function SuggestedReplies({ suggestions, onSelect, onTypeOwn, demoMode }: Props) {
  if (!suggestions.length) return null;

  return (
    <div>
      <div className="flex items-center gap-2 mb-2">
        <Lightbulb className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
        <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          ContextPulse — Suggested replies
        </span>
        {demoMode && (
          <span className="text-[10px] bg-brand-50 dark:bg-brand-900/40 text-brand-700 dark:text-brand-300 px-2 py-0.5 rounded-full font-medium">
            Contextual
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Suggested replies — select to load into compose">
        {suggestions.map((s, i) => (
          <button
            key={`${s}-${i}`}
            onClick={() => onSelect(s)}
            className="text-sm px-3.5 py-2 rounded-xl border border-brand-200 dark:border-brand-700
                       bg-brand-50 dark:bg-brand-900/40
                       text-brand-700 dark:text-brand-300
                       hover:bg-brand-100 dark:hover:bg-brand-900/70
                       transition-colors focus-ring text-left"
            aria-label={`Suggestion: ${s}`}
          >
            {s}
          </button>
        ))}
        {onTypeOwn && (
          <button
            onClick={onTypeOwn}
            className="inline-flex items-center gap-1.5 text-sm px-3.5 py-2 rounded-xl border border-neutral-200 dark:border-neutral-700
                       bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300
                       hover:border-neutral-400 transition-colors focus-ring"
            aria-label="Type my own response"
          >
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            Type my own response
          </button>
        )}
      </div>
    </div>
  );
}
