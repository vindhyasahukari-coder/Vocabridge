"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Wand2, Volume2, X, ToggleLeft, ToggleRight, ShieldCheck, AlertTriangle, RotateCcw, Trash2, Maximize2 } from "lucide-react";
import {
  getSingleWordOptions,
  hasPresetWordOptions,
  type IntentLockAnalysis,
  type SingleWordOption,
} from "@/lib/intentLock";

const WORD_OPTIONS_API = "https://vocabridge-three.vercel.app/api/word-options";

function getWordOptionsEndpoint(): string {
  if (typeof window !== "undefined") {
    const win = window as unknown as { VocaBridgeApp?: unknown; VocaBridgePush?: unknown };
    const isNative = Boolean(win.VocaBridgeApp || win.VocaBridgePush);
    const isStatic = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";
    if (isNative || isStatic || (window.location.protocol === "https:" && window.location.hostname === "localhost")) {
      return WORD_OPTIONS_API;
    }
  }
  return "/api/word-options";
}

type Tone = "neutral" | "polite" | "urgent" | "friendly";

interface Props {
  value: string;
  onChange: (v: string) => void;
  expandedText: string | null;
  intentAnalysis: IntentLockAnalysis | null;
  onExpandedChange: (v: string) => void;
  isExpanding: boolean;
  isSpeaking: boolean;
  largeText?: boolean;
  lang?: string;
  tone: Tone;
  onToneChange: (t: Tone) => void;
  autoSpeak: boolean;
  onAutoSpeakChange: (v: boolean) => void;
  onExpand: (text: string) => void;
  onSpeak: (text: string) => void;
  onClearExpanded: () => void;
}

const TONE_LABELS: Record<"en" | "te" | "hi", Record<Tone, string>> = {
  en: { neutral: "Neutral", polite: "Polite", urgent: "Urgent", friendly: "Friendly" },
  te: { neutral: "సాధారణ", polite: "వినయంగా", urgent: "అత్యవసరం", friendly: "స్నేహంగా" },
  hi: { neutral: "सामान्य", polite: "विनम्र", urgent: "ज़रूरी", friendly: "दोस्ताना" },
};

const COMPOSE_LABELS: Record<
  "en" | "te" | "hi",
  { tone: string; autoSpeak: string; tapSentence: string }
> = {
  en: {
    tone: "Tone:",
    autoSpeak: "Auto-speak (1.5s):",
    tapSentence: "Tap the sentence you mean (speaks immediately):",
  },
  te: {
    tone: "స్వరం:",
    autoSpeak: "ఆటో-స్పీక్ (1.5సె):",
    tapSentence: "మీరు అనుకున్న వాక్యాన్ని నొక్కండి (వెంటనే వినిపిస్తుంది):",
  },
  hi: {
    tone: "लहज़ा:",
    autoSpeak: "ऑटो-स्पीक (1.5से):",
    tapSentence: "जो वाक्य आप कहना चाहते हैं उसे टैप करें (तुरंत बोलेगा):",
  },
};

const TONE_KEYS: Tone[] = ["neutral", "polite", "urgent", "friendly"];

export function ComposePanel({
  value, onChange, expandedText, intentAnalysis, onExpandedChange, isExpanding, isSpeaking, largeText = false,
  lang = "en",
  tone, onToneChange, autoSpeak, onAutoSpeakChange,
  onExpand, onSpeak, onClearExpanded,
}: Props) {
  const locale = (lang === "te" || lang === "hi" ? lang : "en") as "en" | "te" | "hi";
  const cl = COMPOSE_LABELS[locale];
  const baseSingleWordOptions = !expandedText ? getSingleWordOptions(value, lang) : [];
  const [aiWordOptions, setAiWordOptions] = useState<{ key: string; options: SingleWordOption[] } | null>(null);
  const [isLoadingWordOptions, setIsLoadingWordOptions] = useState(false);
  const wordCacheRef = useRef<Map<string, SingleWordOption[]>>(new Map());

  const trimmedWord = value.trim().replace(/[?.!,]+$/g, "");
  const isSingleWord =
    !expandedText &&
    trimmedWord.length >= 2 &&
    trimmedWord.split(/\s+/).length === 1 &&
    !/^\d+$/.test(trimmedWord);
  const needsAiWordOptions = isSingleWord && !hasPresetWordOptions(trimmedWord);
  const wordCacheKey = `${locale}:${trimmedWord.toLowerCase()}`;

  useEffect(() => {
    if (!needsAiWordOptions) {
      setIsLoadingWordOptions(false);
      return;
    }
    const cached = wordCacheRef.current.get(wordCacheKey);
    if (cached) {
      setAiWordOptions({ key: wordCacheKey, options: cached });
      setIsLoadingWordOptions(false);
      return;
    }

    let cancelled = false;
    setIsLoadingWordOptions(true);
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(getWordOptionsEndpoint(), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ word: trimmedWord, lang: locale }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { options?: SingleWordOption[] };
        if (!cancelled && Array.isArray(data.options) && data.options.length > 0) {
          wordCacheRef.current.set(wordCacheKey, data.options);
          setAiWordOptions({ key: wordCacheKey, options: data.options });
        }
      } catch {
        // Offline fallback stays visible seamlessly
      } finally {
        if (!cancelled) setIsLoadingWordOptions(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [needsAiWordOptions, wordCacheKey, trimmedWord, locale]);

  const singleWordOptions =
    needsAiWordOptions && aiWordOptions?.key === wordCacheKey
      ? aiWordOptions.options
      : baseSingleWordOptions;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const autoSpeakTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [undoText, setUndoText] = useState<string | null>(null);
  const [fullScreenOpen, setFullScreenOpen] = useState(false);

  // Auto-focus compose on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  // Auto re-expand with the new tone when expandedText is already open
  const prevToneRef = useRef<Tone>(tone);
  useEffect(() => {
    if (prevToneRef.current === tone) return;
    prevToneRef.current = tone;
    if (expandedText && value.trim()) {
      onExpand(value);
    }
  }, [tone, expandedText, value, onExpand]);

  // Auto-speak: 1.5 s after expansion if toggle is on
  useEffect(() => {
    if (autoSpeak && expandedText) {
      autoSpeakTimer.current = setTimeout(() => {
        onSpeak(expandedText);
      }, 1500);
    }
    return () => {
      if (autoSpeakTimer.current) clearTimeout(autoSpeakTimer.current);
    };
  }, [autoSpeak, expandedText, onSpeak]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (expandedText) {
        onSpeak(expandedText);
      } else {
        onExpand(value);
      }
    }
  };

  return (
    <div className="flex flex-col gap-2" aria-label="Compose message">
      {/* Tone selector */}
      <div className="flex items-center gap-1 flex-wrap" role="group" aria-label="Message tone">
        <span className="text-xs text-slate-400 mr-1">{cl.tone}</span>
        {TONE_KEYS.map((key) => (
          <button
            key={key}
            onClick={() => onToneChange(key)}
            className={`text-xs px-2.5 py-1 rounded-lg border transition-colors focus-ring ${
              tone === key
                ? "bg-brand-500 text-white border-brand-500"
                : "border-brand-200 dark:border-brand-700 text-slate-600 dark:text-slate-400 hover:border-brand-400"
            }`}
            aria-pressed={tone === key}
          >
            {TONE_LABELS[locale][key]}
          </button>
        ))}

        {/* Auto-speak toggle */}
        <div className="ml-auto flex items-center gap-1.5">
          <span className="text-xs text-slate-400">{cl.autoSpeak}</span>
          <button
            onClick={() => onAutoSpeakChange(!autoSpeak)}
            className="focus-ring rounded"
            aria-pressed={autoSpeak}
            aria-label={`Auto-speak is ${autoSpeak ? "on" : "off"}`}
          >
            {autoSpeak
              ? <ToggleRight className="h-5 w-5 text-brand-500" aria-hidden="true" />
              : <ToggleLeft  className="h-5 w-5 text-slate-400"  aria-hidden="true" />
            }
          </button>
        </div>
      </div>

      {/* Single-Word Smart Options: 1-tap positive / negative / question / urgent sentences */}
      {singleWordOptions.length > 0 && (
        <div
          className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/60 dark:bg-teal-950/30 p-2.5 space-y-2"
          aria-label="Quick sentence options for your word"
        >
          <div className="flex items-center justify-between gap-2 px-1">
            <p className="text-[11px] font-semibold text-teal-800 dark:text-teal-300">
              {cl.tapSentence}
            </p>
            {isLoadingWordOptions && (
              <span className="text-[10px] font-medium text-teal-700/80 dark:text-teal-300/80">
                Smart AI…
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {singleWordOptions.map((opt) => (
              <button
                key={opt.sentence}
                type="button"
                onClick={() => onSpeak(opt.sentence)}
                className={`text-left px-3 py-2 rounded-lg text-xs font-medium border transition-colors flex items-center justify-between gap-2 ${
                  opt.intent === "dont-want"
                    ? "bg-white dark:bg-[#14171C] border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 hover:bg-red-50"
                    : opt.intent === "urgent"
                    ? "bg-white dark:bg-[#14171C] border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50"
                    : "bg-white dark:bg-[#14171C] border-neutral-200 dark:border-neutral-700 text-[#0B1D30] dark:text-white hover:bg-teal-50 dark:hover:bg-teal-950/40"
                }`}
              >
                <span className="truncate">{opt.sentence}</span>
                <Volume2 className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Expanded text confirmation box with IntentLock verification */}
      {expandedText && (
        <div
          className={`rounded-xl border-2 p-3.5 relative animate-slide-up space-y-2.5 ${
            intentAnalysis && !intentAnalysis.intentPreserved
              ? "border-red-400 dark:border-red-500 bg-red-50/60 dark:bg-red-950/30"
              : "border-brand-400 dark:border-brand-500 bg-brand-50/70 dark:bg-brand-900/40"
          }`}
          role="status"
          aria-live="polite"
          aria-label="IntentLock expanded text — confirm before speaking"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-brand-700 dark:text-brand-300">
              IntentLock — Review before speaking
            </span>
            {intentAnalysis && (
              intentAnalysis.intentPreserved ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Intent Preserved
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300">
                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                  Unsupported Additions Flagged
                </span>
              )
            )}
          </div>

          {/* Highlighted breakdown: grounded vs inferred vs unsupported */}
          {intentAnalysis && intentAnalysis.segments.length > 0 && (
            <div className="rounded-lg bg-white/80 dark:bg-neutral-900/70 border border-neutral-200/80 dark:border-neutral-800 px-3 py-2 text-xs leading-relaxed">
              <div className="flex flex-wrap gap-1 items-baseline">
                {intentAnalysis.segments.map((seg, idx) => (
                  <span
                    key={idx}
                    className={
                      seg.kind === "unsupported"
                        ? "px-1.5 py-0.5 rounded bg-red-100 dark:bg-red-900/60 text-red-800 dark:text-red-200 font-semibold underline decoration-red-500"
                        : seg.kind === "inferred"
                        ? "px-1 py-0.5 rounded bg-amber-100/80 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200"
                        : "text-neutral-900 dark:text-neutral-100 font-medium"
                    }
                    title={
                      seg.kind === "unsupported"
                        ? "Not in your original input — verify carefully"
                        : seg.kind === "inferred"
                        ? "Inferred grammar/shorthand expansion"
                        : "Directly grounded in your input"
                    }
                  >
                    {seg.text}
                  </span>
                ))}
              </div>
              <div className="mt-1.5 flex flex-wrap gap-3 text-[10px] text-neutral-500 dark:text-neutral-400">
                <span>Normal: your words</span>
                <span className="px-1 rounded bg-amber-100/80 dark:bg-amber-900/40 text-amber-800 dark:text-amber-200">Amber: inferred grammar</span>
                {!intentAnalysis.intentPreserved && (
                  <span className="px-1 rounded bg-red-100 dark:bg-red-900/60 text-red-700 dark:text-red-200">Red: unsupported</span>
                )}
              </div>
            </div>
          )}

          {intentAnalysis && intentAnalysis.ambiguous && intentAnalysis.clarificationQuestion && (
            <p className="text-xs text-amber-800 dark:text-amber-200 font-semibold bg-amber-100/80 dark:bg-amber-900/40 rounded-lg px-3 py-2">
              Clarification needed: {intentAnalysis.clarificationQuestion}
            </p>
          )}

          {intentAnalysis && !intentAnalysis.ambiguous && !intentAnalysis.intentPreserved && (
            <p className="text-[11px] text-red-700 dark:text-red-300 font-medium">
              Flagged additions not in your input: {intentAnalysis.unsupportedAdditions.join(", ")}. Edit below before speaking.
            </p>
          )}

          <textarea
            className={`w-full ${largeText ? "text-base" : "text-sm"} text-brand-900 dark:text-brand-100 bg-white/80 dark:bg-brand-950/60 rounded-lg p-2.5 border border-brand-200 dark:border-brand-700 outline-none focus-ring resize-none`}
            value={expandedText}
            onChange={(e) => onExpandedChange(e.target.value)}
            rows={2}
            aria-label="Expanded message (editable before speaking)"
          />
          <div className="flex gap-2">
            <button
              onClick={() => onSpeak(expandedText)}
              disabled={isSpeaking}
              className="btn-primary py-2 text-xs flex-1 justify-center"
              aria-label="Speak this message"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              {isSpeaking ? "Speaking…" : "Approve & Speak"}
            </button>
            <button
              onClick={onClearExpanded}
              className="btn-ghost p-2"
              aria-label="Dismiss expansion"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          {autoSpeak && (
            <p className="text-[10px] text-brand-500">
              Auto-speak in 1.5 s unless you dismiss…
            </p>
          )}
        </div>
      )}

      {/* Compose textarea + actions */}
      <div className="flex gap-2 items-end">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message or short fragment…  (Enter to expand/speak)"
          rows={3}
          className={`textarea flex-1 ${largeText ? "text-base" : "text-sm"}`}
          aria-label="Compose message"
          aria-describedby="compose-hint"
        />
        <div className="flex flex-col gap-2">
          {/* Expand button */}
          <button
            onClick={() => onExpand(value)}
            disabled={!value.trim() || isExpanding}
            className="btn-secondary min-h-[44px] min-w-[44px] justify-center p-2.5"
            aria-label="Expand with AI"
            title="Expand shorthand"
          >
            {isExpanding
              ? <span className="animate-spin h-4 w-4 border-2 border-brand-500 border-t-transparent rounded-full" aria-hidden="true" />
              : <Wand2 className="h-4 w-4" aria-hidden="true" />
            }
          </button>
          {/* Speak directly */}
          <button
            onClick={() => onSpeak(value)}
            disabled={!value.trim() || isSpeaking}
            className="btn-primary min-h-[44px] min-w-[44px] justify-center p-2.5"
            aria-label="Speak directly"
            title="Speak directly"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Speech Assistant AAC style utility bar: Clear, Undo, Full-screen Display */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!value.trim()}
            onClick={() => {
              setUndoText(value);
              onChange("");
              onClearExpanded();
              textareaRef.current?.focus();
            }}
            className="min-h-[40px] px-3 rounded-lg border border-[#E5E7EB] dark:border-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
          {undoText !== null && (
            <button
              type="button"
              onClick={() => {
                onChange(undoText);
                setUndoText(null);
              }}
              className="min-h-[40px] px-3 rounded-lg border border-[#E5E7EB] dark:border-neutral-800 text-xs font-medium text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Undo
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={!(expandedText || value).trim()}
          onClick={() => setFullScreenOpen(true)}
          className="min-h-[40px] px-3 rounded-lg border border-[#E5E7EB] dark:border-neutral-800 text-xs font-medium text-[#0B1D30] dark:text-white inline-flex items-center gap-1.5 disabled:opacity-40"
          aria-label="Full screen large text display"
        >
          <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          Full Screen
        </button>
      </div>

      <p id="compose-hint" className="text-[11px] text-neutral-500">
        Enter expands shorthand for review. Tap Send to speak immediately.
      </p>

      {fullScreenOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-between bg-white dark:bg-[#0D0F12] p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Full screen message display"
        >
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setFullScreenOpen(false)}
              className="min-h-[48px] min-w-[48px] inline-flex items-center justify-center rounded-xl border border-[#E5E7EB] dark:border-neutral-800 text-[#0B1D30] dark:text-white"
              aria-label="Close full screen display"
            >
              <X className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center text-center px-2">
            <p className="text-3xl sm:text-5xl font-bold text-[#0B1D30] dark:text-white leading-tight break-words">
              {(expandedText || value).trim()}
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => onSpeak((expandedText || value).trim())}
              disabled={isSpeaking}
              className="flex-1 android-btn-primary text-base"
            >
              <Volume2 className="h-5 w-5" aria-hidden="true" />
              {isSpeaking ? "Speaking…" : "Speak"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
