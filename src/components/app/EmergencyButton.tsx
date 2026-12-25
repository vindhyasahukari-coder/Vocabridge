"use client";

import { useState, useEffect } from "react";
import { AlertTriangle, Square, Pencil, Check } from "lucide-react";

interface Props {
  onPress: (phrase: string) => void;
  onStop: () => void;
  isSpeaking: boolean;
  isConnected: boolean;
  lastDelivery?: "webrtc" | "relay" | "local" | null;
  lang?: string;
}

const DEFAULT_EMERGENCY_TEXT: Record<"en" | "te" | "hi", string> = {
  en: "I cannot speak. This is an emergency. Please stay on the line.",
  te: "నేను మాట్లాడలేను. ఇది అత్యవసరం. దయచేసి లైన్‌లో ఉండండి.",
  hi: "मैं बोल नहीं सकता। यह आपातकाल है। कृपया लाइन पर बने रहें।",
};

const EMERGENCY_LABELS: Record<
  "en" | "te" | "hi",
  {
    title: string;
    button: string;
    stop: string;
    playedLocal: string;
    sentCall: string;
    callHint: string;
    offlineHint: string;
    phraseLabel: string;
    disclaimer: string;
  }
> = {
  en: {
    title: "Emergency Mode",
    button: "Emergency Alert",
    stop: "Stop",
    playedLocal: "Played locally",
    sentCall: "Transmitted through call",
    callHint: "Transmits into call & plays offline.",
    offlineHint: "Plays offline via device speakers.",
    phraseLabel: "Phrase",
    disclaimer: "does not contact emergency services.",
  },
  te: {
    title: "అత్యవసర మోడ్",
    button: "అత్యవసర హెచ్చరిక",
    stop: "ఆపు",
    playedLocal: "ఈ ఫోన్‌లో వినిపించింది",
    sentCall: "కాల్ ద్వారా పంపబడింది",
    callHint: "కాల్‌లో పంపుతుంది మరియు ఆఫ్‌లైన్‌లో వినిపిస్తుంది.",
    offlineHint: "ఫోన్ స్పీకర్‌లలో ఆఫ్‌లైన్‌లో వినిపిస్తుంది.",
    phraseLabel: "వాక్యం",
    disclaimer: "ఇది అత్యవసర సేవలకు కాల్ చేయదు.",
  },
  hi: {
    title: "आपातकालीन मोड",
    button: "आपातकालीन अलर्ट",
    stop: "रोकें",
    playedLocal: "इस फ़ोन पर चला",
    sentCall: "कॉल के ज़रिए भेजा गया",
    callHint: "कॉल में भेजता है और ऑफ़लाइन बजता है।",
    offlineHint: "फ़ोन स्पीकर पर ऑफ़लाइन बजता है।",
    phraseLabel: "वाक्य",
    disclaimer: "यह आपातकालीन सेवाओं से संपर्क नहीं करता।",
  },
};

const STORAGE_KEY = "vb-emergency-phrase";

export function EmergencyButton({ onPress, onStop, isSpeaking, isConnected, lastDelivery, lang = "en" }: Props) {
  const locale = (lang === "te" || lang === "hi" ? lang : "en") as "en" | "te" | "hi";
  const lbl = EMERGENCY_LABELS[locale];
  const defaultPhrase = DEFAULT_EMERGENCY_TEXT[locale];
  const [customPhrase, setCustomPhrase] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved && saved.trim() ? saved : null;
    } catch {
      return null;
    }
  });
  const [editing, setEditing] = useState(false);
  const phrase = customPhrase ?? defaultPhrase;

  const savePhrase = () => {
    const clean = phrase.trim();
    if (!clean || clean === defaultPhrase) {
      setCustomPhrase(null);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Ignore
      }
    } else {
      setCustomPhrase(clean);
      try {
        localStorage.setItem(STORAGE_KEY, clean);
      } catch {
        // Ignore
      }
    }
    setEditing(false);
  };

  return (
    <div className="card p-4 border-red-200 dark:border-red-900/60 bg-red-50/50 dark:bg-red-950/20 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
          {lbl.title}
        </span>
        <div className="flex items-center gap-1.5">
          {lastDelivery && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/80 dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-red-200 dark:border-red-800">
              {lastDelivery === "local" ? lbl.playedLocal : lbl.sentCall}
            </span>
          )}
          <button
            type="button"
            onClick={() => (editing ? savePhrase() : setEditing(true))}
            className="btn-ghost p-1 text-xs text-red-700 dark:text-red-300"
            aria-label={editing ? "Save emergency phrase" : "Customize emergency phrase"}
          >
            {editing ? <Check className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {editing && (
        <input
          type="text"
          value={phrase}
          onChange={(e) => setCustomPhrase(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && savePhrase()}
          className="input text-xs py-2 bg-white dark:bg-neutral-900"
          aria-label="Custom emergency announcement"
        />
      )}

      <div className="flex gap-2">
        <button
          onClick={() => onPress(phrase)}
          disabled={isSpeaking}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl
                     bg-red-600 hover:bg-red-700 active:bg-red-800
                     text-white font-bold text-sm
                     transition-colors focus-ring shadow-sm
                     disabled:opacity-60 disabled:cursor-not-allowed"
          aria-label={lbl.button}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          {lbl.button}
        </button>

        {isSpeaking && (
          <button
            onClick={onStop}
            className="px-4 py-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-bold text-xs flex items-center gap-1.5 focus-ring"
            aria-label={lbl.stop}
          >
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            {lbl.stop}
          </button>
        )}
      </div>

      <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
        {isConnected ? lbl.callHint : lbl.offlineHint} {lbl.phraseLabel}: &ldquo;{phrase}&rdquo; — {lbl.disclaimer}
      </p>
    </div>
  );
}
