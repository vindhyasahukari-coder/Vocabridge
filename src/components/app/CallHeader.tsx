"use client";

import { useState, useCallback } from "react";
import { PhoneOff, Copy, Check, Globe, Square, Type, Mic, MicOff, ArrowLeftRight } from "lucide-react";
import type { PeerState, CallRole } from "@/lib/usePeer";
import { LANGUAGES } from "@/lib/content";
import { getUIStrings } from "@/lib/i18n";

interface Props {
  myPeerId: string | null;
  sessionCode: string | null;
  peerState: PeerState;
  onEndCall: () => void;
  error: string | null;
  lang: string;
  onLangChange: (l: string) => void;
  showDebug: boolean;
  onToggleDebug: () => void;
  isSpeaking: boolean;
  onStopSpeaking: () => void;
  largeText: boolean;
  onToggleLargeText: () => void;
  callRole: CallRole;
  onSwitchRole: () => void;
  micMuted: boolean;
  onToggleMicMute: () => void;
}

export function CallHeader({
  myPeerId, sessionCode, peerState, onEndCall, error,
  lang, onLangChange,
  isSpeaking, onStopSpeaking, largeText, onToggleLargeText,
  callRole, onSwitchRole, micMuted, onToggleMicMute,
}: Props) {
  const [copied, setCopied] = useState(false);
  const t = getUIStrings(lang);

  const copyLink = useCallback(() => {
    if (!myPeerId) return;
    const url = `${window.location.origin}/app?role=speaking&peer=${myPeerId}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }, [myPeerId]);

  return (
    <div className="border-b border-brand-100 dark:border-brand-800 bg-white/95 dark:bg-brand-950/90 backdrop-blur px-4 py-2.5">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">

        {/* Left: Connection status + invite link */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full ${
            peerState === "connected"  ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300" :
            peerState === "connecting" ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" :
            peerState === "error"      ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300" :
                                         "bg-brand-50 text-brand-700 dark:bg-brand-900/50 dark:text-brand-300"
          }`}>
            <span className={`h-2 w-2 rounded-full ${
              peerState === "connected"  ? "bg-emerald-500 animate-pulse" :
              peerState === "connecting" ? "bg-amber-500 animate-pulse" :
              peerState === "error"      ? "bg-amber-500" :
                                           "bg-brand-500"
            }`} aria-hidden="true" />
            {peerState === "connected"  ? t.connected :
             peerState === "connecting" ? t.connecting :
             peerState === "error"      ? t.offlineReady : t.readyToTalk}
          </div>

          {isSpeaking && (
            <button
              onClick={onStopSpeaking}
              className="btn-danger min-h-[44px] px-4 py-0 text-sm font-bold inline-flex items-center gap-1.5"
              aria-label={t.stop}
            >
              <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              {t.stop}
            </button>
          )}

          {sessionCode && peerState !== "connected" && (
            <button
              onClick={copyLink}
              className="btn-ghost h-8 px-2.5 text-xs inline-flex items-center gap-1.5 font-mono"
              title="Copy invite link to share with the partner phone"
              aria-label={copied ? "Link copied" : "Copy invite link"}
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : sessionCode}
            </button>
          )}
        </div>

        {/* Right: Call controls + role switch + language + settings + debug */}
        <div className="flex items-center gap-2 flex-wrap">
          {(peerState === "connected" || peerState === "connecting") && (
            <button
              onClick={onEndCall}
              className="btn-danger min-h-[44px] px-3.5 py-0 text-xs font-bold"
              aria-label={t.endCall}
            >
              <PhoneOff className="h-4 w-4" aria-hidden="true" /> {t.endCall}
            </button>
          )}

          <button
            onClick={onSwitchRole}
            className="btn-ghost min-h-[44px] px-3 text-xs inline-flex items-center gap-1.5"
            title="Switch communication view"
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{callRole === "nonspeaking" ? t.textModeLabel : t.speechModeLabel}</span>
          </button>

          {peerState === "connected" && (
            <button
              onClick={onToggleMicMute}
              className={`btn-ghost min-h-[44px] px-3 text-xs inline-flex items-center gap-1 ${
                micMuted ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"
              }`}
              aria-pressed={!micMuted}
              aria-label={micMuted ? "Unmute microphone" : "Mute microphone"}
            >
              {micMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              <span className="hidden sm:inline">{micMuted ? "Mic Off" : "Mic On"}</span>
            </button>
          )}

          <div className="flex items-center gap-1.5">
            <Globe className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
            <select
              value={lang}
              onChange={(e) => onLangChange(e.target.value)}
              className="min-h-[44px] text-xs bg-white dark:bg-brand-900/60 border border-brand-200 dark:border-brand-700 rounded-xl px-2.5 py-1 focus-ring"
              aria-label="Language"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} disabled={l.status === "planned"}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={onToggleLargeText}
            className={`btn-ghost min-h-[44px] min-w-[44px] p-0 justify-center ${largeText ? "bg-brand-100 dark:bg-brand-900/60 text-brand-600 dark:text-brand-300" : ""}`}
            aria-pressed={largeText}
            aria-label="Toggle large text"
            title="Toggle large accessible text"
          >
            <Type className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {error && (
        <p className="max-w-5xl mx-auto mt-2 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
