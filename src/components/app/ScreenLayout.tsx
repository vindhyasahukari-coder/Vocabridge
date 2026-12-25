"use client";

import { ArrowLeft } from "lucide-react";

interface Props {
  title: string;
  subtitle?: string;
  backLabel?: string;
  onBack: () => void;
  rightAction?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Native Android secondary screen layout:
 * Single 56px top app bar (safe-area aware) + hairline divider + calm neutral canvas.
 */
export function ScreenLayout({
  title,
  subtitle,
  backLabel = "Back",
  onBack,
  rightAction,
  children,
}: Props) {
  return (
    <div className="flex-1 flex flex-col min-h-0 android-canvas">
      <header className="sticky top-0 z-20 android-bar px-2 shrink-0">
        <div className="max-w-xl mx-auto h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[48px] min-w-[48px] px-2.5 inline-flex items-center gap-1.5 rounded-xl text-sm font-medium text-[#111315] dark:text-neutral-100 active:bg-neutral-100 dark:active:bg-neutral-800 focus-ring"
            aria-label={backLabel}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>{backLabel}</span>
          </button>

          <h1 className="text-[17px] font-semibold tracking-tight text-[#111315] dark:text-white truncate">
            {title}
          </h1>

          <div className="min-w-[64px] flex justify-end">{rightAction}</div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto scrollbar-thin">
        <div className="max-w-xl mx-auto px-4 py-4 space-y-4">
          {subtitle && (
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              {subtitle}
            </p>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}
