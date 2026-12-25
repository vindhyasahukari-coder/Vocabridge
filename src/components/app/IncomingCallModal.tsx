"use client";

import { useEffect } from "react";
import { PhoneIncoming, PhoneOff, MessageSquareText, Mic } from "lucide-react";
import type { CallRole, IncomingCallerInfo } from "@/lib/usePeer";

interface Props {
  caller: IncomingCallerInfo;
  onAccept: (role: CallRole) => void;
  onDecline: () => void;
}

declare global {
  interface Window {
    VocaBridgeRingtone?: {
      startRing: () => void;
      stopRing: () => void;
    };
  }
}

export function IncomingCallModal({ caller, onAccept, onDecline }: Props) {
  // Real native Android system ringtone (when in APK) + WebAudio fallback + repeating vibration
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    let ctx: AudioContext | null = null;
    const hasNativeRingtone =
      typeof window !== "undefined" && Boolean(window.VocaBridgeRingtone?.startRing);

    const playTone = (startAt: number, duration: number, freq: number) => {
      if (!ctx || ctx.state === "closed") return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startAt);
      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.linearRampToValueAtTime(0.14, startAt + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + duration);
    };
    const vibratePulse = () => {
      try {
        navigator.vibrate?.([400, 180, 400]);
      } catch {
        // Ignore on devices without vibration support
      }
    };
    const ringAndVibrate = () => {
      vibratePulse();
      if (hasNativeRingtone) return;
      if (!ctx || ctx.state === "closed") return;
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      // Classic gentle double-ring fallback for desktop/web browsers
      playTone(now, 0.35, 480);
      playTone(now, 0.35, 620);
      playTone(now + 0.5, 0.35, 480);
      playTone(now + 0.5, 0.35, 620);
    };

    if (hasNativeRingtone) {
      try {
        window.VocaBridgeRingtone?.startRing();
      } catch {
        // Ignore
      }
    } else {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        ctx = new AudioCtx();
      } catch {
        ctx = null;
      }
    }

    ringAndVibrate();
    interval = setInterval(ringAndVibrate, 2200);

    return () => {
      if (interval) clearInterval(interval);
      if (hasNativeRingtone) {
        try {
          window.VocaBridgeRingtone?.stopRing();
        } catch {
          // Ignore
        }
      }
      try {
        navigator.vibrate?.(0);
      } catch {
        // Ignore
      }
      if (ctx && ctx.state !== "closed") {
        void ctx.close().catch(() => {});
      }
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="incoming-call-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#111113] border border-neutral-200 dark:border-neutral-800 p-6 shadow-2xl space-y-6 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-600 dark:text-emerald-400 animate-pulse-ring">
          <PhoneIncoming className="h-8 w-8" aria-hidden="true" />
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
            Incoming VocaBridge Call
          </p>
          <h2 id="incoming-call-title" className="text-2xl font-extrabold text-[#0b0b0c] dark:text-white">
            {caller.name || caller.phone || caller.peerId}
          </h2>
          {caller.name && (caller.phone || caller.peerId) && (
            <p className="text-xs font-mono text-neutral-500">{caller.phone || caller.peerId}</p>
          )}
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
            Choose how you want to lift and answer this call:
          </p>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            onClick={() => onAccept("nonspeaking")}
            className="w-full flex items-center gap-3 p-4 rounded-2xl bg-[#0b0b0c] hover:bg-neutral-800 dark:bg-white dark:text-[#0b0b0c] dark:hover:bg-neutral-200 text-white text-left transition-colors focus-ring"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 dark:bg-black/10 shrink-0">
              <MessageSquareText className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold">Answer — Deaf / Nonspeaking (AAC)</p>
              <p className="text-xs opacity-75">Read live captions &amp; reply with type/pictures</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onAccept("speaking")}
            className="w-full flex items-center gap-3 p-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-left transition-colors focus-ring"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 shrink-0">
              <Mic className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold">Answer — Normal / Speaking Mode</p>
              <p className="text-xs opacity-85">Speak naturally &amp; hear their AI voice</p>
            </div>
          </button>

          <button
            type="button"
            onClick={onDecline}
            className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-red-50 hover:bg-red-100 dark:bg-red-950/40 dark:hover:bg-red-950/70 text-red-600 dark:text-red-400 font-semibold text-sm transition-colors focus-ring"
          >
            <PhoneOff className="h-4 w-4" aria-hidden="true" />
            Decline
          </button>
        </div>
      </div>
    </div>
  );
}
