"use client";

import { Info } from "lucide-react";

/**
 * CalleeBanner
 * Shown to the callee's browser when the call connects.
 * Hardcoded as a persistent visible notice on the caller's screen too —
 * so the caller is aware the callee disclosure is in place.
 */
export function CalleeBanner() {
  return (
    <div
      className="flex items-start gap-2 rounded-xl bg-brand-50 dark:bg-brand-900/40 border border-brand-200 dark:border-brand-700 px-4 py-3 text-xs text-brand-700 dark:text-brand-300"
      role="note"
      aria-label="Callee privacy disclosure"
    >
      <Info className="h-4 w-4 shrink-0 mt-0.5 text-brand-500" aria-hidden="true" />
      <span>
        <strong>Privacy:</strong> The person you are calling sees this message:{" "}
        <em>
          &ldquo;This person is using VocaBridge, an AI voice assistant. Their typed
          messages are expanded by AI and spoken on their behalf.&rdquo;
        </em>
        {" "}Call audio is not recorded by default.
      </span>
    </div>
  );
}
