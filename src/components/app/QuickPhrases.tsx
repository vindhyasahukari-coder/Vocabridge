"use client";

import { useState } from "react";

interface Props {
  phrases: string[];
  onSelect: (phrase: string) => void;
}

const CATEGORIES: { id: string; label: string; items: string[] }[] = [
  {
    id: "everyday",
    label: "Everyday",
    items: [
      "Yes, I understand.",
      "Please repeat that.",
      "Give me a moment to type.",
      "Thank you very much.",
    ],
  },
  {
    id: "appointments",
    label: "Appointments",
    items: [
      "Yes, that time works for me.",
      "Can we reschedule the appointment?",
      "I am running 10 minutes late.",
      "Please confirm the date and time.",
    ],
  },
  {
    id: "work",
    label: "Work & Ed",
    items: [
      "I agree with that plan.",
      "Could you share that in chat or email?",
      "I have a quick question.",
      "Let's schedule a follow-up.",
    ],
  },
  {
    id: "help",
    label: "Help",
    items: [
      "I need assistance right now.",
      "Could you please slow down?",
      "Please call my family member.",
      "I am using an AI voice assistant.",
    ],
  },
];

export function QuickPhrases({ phrases, onSelect }: Props) {
  const [tab, setTab] = useState<string>("saved");

  const activeItems =
    tab === "saved"
      ? phrases
      : CATEGORIES.find((c) => c.id === tab)?.items ?? phrases;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">One-tap Quick Phrases</p>
      </div>

      {/* Category tabs */}
      <div className="flex flex-wrap gap-1" role="tablist" aria-label="Quick phrase categories">
        <button
          role="tab"
          aria-selected={tab === "saved"}
          onClick={() => setTab("saved")}
          className={`text-[11px] px-2.5 py-1 rounded-full font-medium transition-colors focus-ring ${
            tab === "saved"
              ? "bg-[#0b0b0c] text-white dark:bg-white dark:text-[#0b0b0c]"
              : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200"
          }`}
        >
          Saved
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={tab === c.id}
            onClick={() => setTab(c.id)}
            className={`text-[11px] px-2.5 py-1 rounded-full font-medium transition-colors focus-ring ${
              tab === c.id
                ? "bg-[#0b0b0c] text-white dark:bg-white dark:text-[#0b0b0c]"
                : "bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div
        className="flex flex-wrap gap-2 pt-0.5"
        role="group"
        aria-label="Quick phrases — select to load into compose"
      >
        {activeItems.length === 0 ? (
          <div className="w-full rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 p-6 text-center space-y-1">
            <p className="text-sm font-semibold text-[#0b0b0c] dark:text-white">
              No saved phrases yet.
            </p>
            <p className="text-xs text-neutral-500">
              Add phrases you use often in Settings.
            </p>
          </div>
        ) : (
          activeItems.map((phrase) => (
            <button
              key={phrase}
              onClick={() => onSelect(phrase)}
              className="text-sm px-3.5 py-2.5 rounded-xl text-left font-medium
                         bg-brand-50/70 dark:bg-brand-900/50
                         border border-brand-200 dark:border-brand-700
                         text-brand-800 dark:text-brand-200
                         hover:border-brand-400 hover:bg-brand-100 dark:hover:bg-brand-900
                         transition-colors focus-ring min-h-[44px]"
              title={phrase}
              aria-label={phrase}
            >
              {phrase}
            </button>
          ))
        )}
      </div>
    </div>
  );
}
