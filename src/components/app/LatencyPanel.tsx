"use client";

import { Timer, Cpu, Wifi } from "lucide-react";
import type { LatencyBreakdown } from "@/lib/useTTS";

interface Props {
  latency: LatencyBreakdown | null;
  engine: "elevenlabs" | "native-android" | "browser" | "none";
  llmMs: number | null;
  ttsDemoMode: boolean;
}

export function LatencyPanel({ latency, engine, llmMs, ttsDemoMode }: Props) {
  return (
    <div className="card p-4 text-xs space-y-2 border-amber-200 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-900/10">
      <div className="flex items-center gap-2 font-semibold text-amber-700 dark:text-amber-300">
        <Timer className="h-4 w-4" aria-hidden="true" />
        Debug / Latency panel
      </div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-1.5">
          <Cpu className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
          LLM expand:
        </div>
        <span className="font-mono">{llmMs != null ? `${llmMs} ms` : "—"}</span>

        <div className="flex items-center gap-1.5">
          <Wifi className="h-3.5 w-3.5 text-brand-500" aria-hidden="true" />
          TTS (typed → audio):
        </div>
        <span className="font-mono">{latency?.ttsMs != null ? `${latency.ttsMs} ms` : "—"}</span>

        <div>Total (type → sound):</div>
        <span className="font-mono">{latency?.totalMs != null ? `${latency.totalMs} ms` : "—"}</span>

        <div>TTS engine:</div>
        <span className={`font-mono ${engine === "elevenlabs" || engine === "native-android" ? "text-emerald-600" : "text-amber-600"}`}>
          {engine === "elevenlabs"
            ? "ElevenLabs"
            : engine === "native-android"
            ? "Native Android TTS"
            : "Browser speechSynthesis"}
          {ttsDemoMode ? " [local]" : ""}
        </span>
      </div>
    </div>
  );
}
