"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, MicOff, AlertCircle, Send, Copy, Check, Trash2 } from "lucide-react";
import type { Utterance } from "@/lib/useSpeechRecognition";
import type { PeerState } from "@/lib/usePeer";

interface Props {
  utterances: Utterance[];
  interim: string;
  isListening: boolean;
  sttSupported: boolean;
  sttError?: string | null;
  isNonspeakingReceiver?: boolean;
  onStartListening: () => void;
  onStopListening: () => void;
  onSendManualCaption?: (text: string) => void;
  onClear?: () => void;
  peerState: PeerState;
}

export function CaptionsPanel({
  utterances, interim, isListening, sttSupported, sttError, isNonspeakingReceiver = false,
  onStartListening, onStopListening, onSendManualCaption, onClear, peerState,
}: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [manualCaption, setManualCaption] = useState("");
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    const text = utterances.map((u) => u.text).join("\n");
    if (!text) return;
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [utterances, interim]);

  return (
    <section
      className="rounded-xl bg-white dark:bg-[#14171C] border border-[#E5E7EB] dark:border-neutral-800 flex flex-col flex-1 min-h-[240px] lg:min-h-[320px] overflow-hidden"
      aria-label="Live captions from partner"
      aria-live="polite"
      aria-atomic="false"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E5E7EB] dark:border-neutral-800">
        <div className="flex items-center gap-2">
          {isListening ? (
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
              <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Listening</span>
            </span>
          ) : (
            <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">Live Captions</span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          {utterances.length > 0 && (
            <>
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[36px] px-2 rounded-lg text-xs text-neutral-600 dark:text-neutral-300 inline-flex items-center gap-1 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                aria-label="Copy transcript"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
              {onClear && (
                <button
                  type="button"
                  onClick={onClear}
                  className="min-h-[36px] px-2 rounded-lg text-xs text-neutral-500 hover:text-red-600 inline-flex items-center"
                  aria-label="Clear captions"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          )}

          {isNonspeakingReceiver && peerState === "connected" ? (
          <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            Receiving from partner
          </span>
        ) : sttSupported ? (
          <button
            onClick={isListening ? onStopListening : onStartListening}
            className={`min-h-[40px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold transition-colors focus-ring ${
              isListening
                ? "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300"
                : "bg-neutral-100 text-[#0B1D30] dark:bg-neutral-800 dark:text-white"
            }`}
            aria-pressed={isListening}
            aria-label={isListening ? "Stop captions" : "Show captions"}
          >
            {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            {isListening ? "Stop" : "Start"}
          </button>
        ) : (
          <span className="flex items-center gap-1 text-xs text-amber-600">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Unavailable
          </span>
        )}
        </div>
      </div>

      {sttError && (
        <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{sttError}</span>
        </div>
      )}

      {/* Transcript (Google Live Transcribe inspired large readable text) */}
      <div className="flex-1 overflow-y-auto px-4 py-4 scrollbar-thin space-y-3">
        {utterances.length === 0 && !interim && (
          <p className="text-sm text-neutral-400 italic">
            {peerState === "connected"
              ? "Waiting for the other person to speak…"
              : "Captions appear here when listening is on or during a call."}
          </p>
        )}
        {utterances.map((u) => {
          const isSelf = u.text.startsWith("[Remote Voice]") || u.text.startsWith("[Sign to Text]");
          const rawClean = u.text
            .replace(/^\[Remote Voice\]\s*/, "")
            .replace(/^\[Sign to Text\]\s*/, "");
          const origMarkerIdx = rawClean.indexOf("\n[orig:");
          const mainText = origMarkerIdx >= 0 ? rawClean.slice(0, origMarkerIdx) : rawClean;
          const origText = origMarkerIdx >= 0 ? rawClean.slice(origMarkerIdx + 7, -1) : null;
          const timeStr = new Date(u.timestamp).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          });
          return (
            <div
              key={u.id}
              className={`flex flex-col ${isSelf ? "items-end" : "items-start"}`}
            >
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                  {isSelf ? (u.text.startsWith("[Sign to Text]") ? "You (Sign)" : "You") : "Partner"}
                </span>
                <span className="text-[10px] text-neutral-400">{timeStr}</span>
              </div>
              <div
                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-base sm:text-lg leading-relaxed ${
                  isSelf
                    ? "bg-[#0B1D30] text-white dark:bg-teal-700"
                    : "bg-neutral-100 text-[#0B1D30] dark:bg-neutral-800 dark:text-white"
                }`}
              >
                <p>{mainText}</p>
                {origText && (
                  <p className="mt-1 text-xs opacity-70 border-t border-current/15 pt-1">
                    {origText}
                  </p>
                )}
              </div>
            </div>
          );
        })}
        {interim && (
          <div className="flex flex-col items-start opacity-80">
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                Partner · Speaking…
              </span>
            </div>
            <div className="max-w-[90%] rounded-2xl px-3.5 py-2 text-base sm:text-lg text-neutral-600 dark:text-neutral-300 italic bg-neutral-50 dark:bg-neutral-900 border border-dashed border-neutral-300 dark:border-neutral-700 leading-relaxed">
              {interim}
            </div>
          </div>
        )}
        <div ref={bottomRef} aria-hidden="true" />
      </div>

      {onSendManualCaption && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const clean = manualCaption.trim();
            if (!clean) return;
            onSendManualCaption(clean);
            setManualCaption("");
          }}
          className="px-3 py-2.5 border-t border-[#E5E7EB] dark:border-neutral-800 flex gap-2"
        >
          <input
            type="text"
            value={manualCaption}
            onChange={(e) => setManualCaption(e.target.value)}
            placeholder="Type caption manually if browser mic/STT is blocked…"
            className="input flex-1 text-xs py-2"
            aria-label="Manual caption input"
          />
          <button
            type="submit"
            disabled={!manualCaption.trim()}
            className="min-h-[38px] px-3 rounded-lg bg-[#0B1D30] dark:bg-teal-600 text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Send
          </button>
        </form>
      )}
    </section>
  );
}
