"use client";

import { Sparkles } from "lucide-react";

export function DemoBanner() {
  return (
    <div
      className="flex items-center justify-center gap-2 bg-brand-50 dark:bg-brand-900/40 border-b border-brand-100 dark:border-brand-800 text-brand-700 dark:text-brand-200 text-xs font-medium py-1.5 px-4"
      role="status"
      aria-live="polite"
    >
      <Sparkles className="h-3.5 w-3.5 shrink-0 text-brand-500" aria-hidden="true" />
      <span>Smart Offline Engine active — works anywhere using built-in expansion &amp; device voice.</span>
    </div>
  );
}
