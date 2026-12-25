/**
 * /lib/useTTS.ts
 * Text-to-speech hook.
 * Tries ElevenLabs API first (server-proxied); falls back to browser speechSynthesis.
 * Records latency per stage.
 */
"use client";

import { useCallback, useRef, useState } from "react";

export interface LatencyBreakdown {
  llmMs?: number;
  ttsMs?: number;
  totalMs?: number;
}

export interface SpeakOptions {
  interrupt?: boolean;
  utteranceId?: string;
}

export interface UseTTSResult {
  speak: (text: string, lang?: string, options?: SpeakOptions) => Promise<"elevenlabs" | "native-android" | "browser">;
  stop: () => void;
  isSpeaking: boolean;
  ttsError: string | null;
  isLanguageAvailable: (bcp47: string) => boolean;
  latency: LatencyBreakdown | null;
  engine: "elevenlabs" | "native-android" | "browser" | "none";
  demoMode: boolean;
}

declare global {
  interface Window {
    VocaBridgeTTS?: {
      isAvailable: () => boolean;
      isLanguageAvailable: (bcp47: string) => boolean;
      speak: (text: string, bcp47: string, rate: number, pitch: number) => void;
      speakWithId?: (utteranceId: string, text: string, bcp47: string, rate: number, pitch: number, interrupt: boolean) => void;
      stop: () => void;
    };
    __vbOnTtsStart?: (id: string) => void;
    __vbOnTtsDone?: (id: string) => void;
    __vbOnTtsError?: (id: string, code: string) => void;
    __vbOnTtsStop?: (id: string) => void;
  }
}

function detectScriptBcp47(text: string, fallback: string): string {
  if (/[\u0C00-\u0C7F]/.test(text)) return "te-IN";
  if (/[\u0900-\u097F]/.test(text)) return "hi-IN";
  return fallback;
}

export function useTTS(
  voiceId = "Rachel",
  rate = 1,
  pitch = 1,
  onAudioCreated?: (audio: HTMLAudioElement) => void
): UseTTSResult {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [latency, setLatency] = useState<LatencyBreakdown | null>(null);
  const [engine, setEngine] = useState<"elevenlabs" | "native-android" | "browser" | "none">("browser");
  const [demoMode, setDemoMode] = useState(
    process.env.NEXT_PUBLIC_DEMO_MODE === "true"
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const nativeResolversRef = useRef<Map<string, () => void>>(new Map());

  const speakBrowser = useCallback(
    (text: string, lang = "en-IN"): Promise<void> => {
      return new Promise((resolve) => {
        const effectiveLang = detectScriptBcp47(text, lang);
        const synth = window.speechSynthesis;
        const utt = new SpeechSynthesisUtterance(text);
        utt.lang = effectiveLang;
        utt.rate = rate;
        utt.pitch = pitch;

        // Pick a voice that matches effectiveLang strictly if available
        const voices = synth.getVoices();
        const match =
          voices.find((v) => v.lang.toLowerCase() === effectiveLang.toLowerCase()) ||
          voices.find((v) => v.lang.toLowerCase().startsWith(effectiveLang.slice(0, 2).toLowerCase()));
        if (match) utt.voice = match;

        utt.onstart = () => setIsSpeaking(true);
        utt.onend   = () => { setIsSpeaking(false); resolve(); };
        utt.onerror = () => { setIsSpeaking(false); resolve(); };
        synth.speak(utt);
      });
    },
    [rate, pitch]
  );

  const isLanguageAvailable = useCallback((bcp47: string): boolean => {
    if (typeof window === "undefined") return false;
    if (window.VocaBridgeTTS?.isAvailable()) {
      return window.VocaBridgeTTS.isLanguageAvailable(bcp47);
    }
    if ("speechSynthesis" in window) {
      const voices = window.speechSynthesis.getVoices();
      if (!voices.length) return true; // Browser voices may load asynchronously
      return voices.some((v) => v.lang.toLowerCase().startsWith(bcp47.slice(0, 2).toLowerCase()));
    }
    return false;
  }, []);

  const speak = useCallback(
    async (text: string, lang = "en-IN", options?: SpeakOptions): Promise<"elevenlabs" | "native-android" | "browser"> => {
      if (!text.trim()) return "browser";
      const effectiveLang = detectScriptBcp47(text, lang);
      setTtsError(null);
      const t0 = performance.now();
      const interrupt = options?.interrupt ?? true;
      const uttId = options?.utteranceId ?? `vb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const isNativeApk = typeof window !== "undefined" && Boolean(window.VocaBridgeTTS?.isAvailable());
      const isStaticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

      // 1. Try ElevenLabs via API route only on web server (never inside static APK)
      if (!isNativeApk && !isStaticExport && !demoMode && process.env.NEXT_PUBLIC_DEMO_MODE !== "true") {
        try {
          const res = await fetch("/api/tts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text, voiceId, lang: effectiveLang }),
          });

          if (res.ok) {
            const ttsStart = performance.now();
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audio.crossOrigin = "anonymous";
            audioRef.current = audio;
            onAudioCreated?.(audio);
            setEngine("elevenlabs");

            await new Promise<void>((resolve) => {
              audio.oncanplaythrough = () => {
                setLatency({
                  ttsMs: Math.round(performance.now() - ttsStart),
                  totalMs: Math.round(performance.now() - t0),
                });
                setIsSpeaking(true);
                audio.play();
              };
              audio.onended = () => { setIsSpeaking(false); URL.revokeObjectURL(url); resolve(); };
              audio.onerror = () => { setIsSpeaking(false); URL.revokeObjectURL(url); resolve(); };
            });
            return "elevenlabs";
          }
        } catch {
          console.warn("ElevenLabs TTS unavailable — using device TTS fallback.");
          setDemoMode(true);
        }
      }

      // 2. Native Android TextToSpeech (when running inside VocaBridge.apk)
      if (isNativeApk && window.VocaBridgeTTS) {
        setEngine("native-android");
        window.__vbOnTtsStart = () => {
          setIsSpeaking(true);
        };
        window.__vbOnTtsDone = (id: string) => {
          const resolveFn = nativeResolversRef.current.get(id);
          if (resolveFn) {
            nativeResolversRef.current.delete(id);
            resolveFn();
          }
          if (nativeResolversRef.current.size === 0) setIsSpeaking(false);
        };
        window.__vbOnTtsStop = (id: string) => {
          const resolveFn = nativeResolversRef.current.get(id);
          if (resolveFn) {
            nativeResolversRef.current.delete(id);
            resolveFn();
          }
          if (nativeResolversRef.current.size === 0) setIsSpeaking(false);
        };
        window.__vbOnTtsError = (id: string, code: string) => {
          if (code.startsWith("tts-lang-unavailable:")) {
            const missingLocale = code.split(":")[1] || lang;
            setTtsError(`Voice data for ${missingLocale} is not installed on this Android device. Install it in Android Settings → Text-to-speech output.`);
          } else {
            setTtsError(`Speech engine error (${code}).`);
          }
          const resolveFn = nativeResolversRef.current.get(id);
          if (resolveFn) {
            nativeResolversRef.current.delete(id);
            resolveFn();
          }
          if (nativeResolversRef.current.size === 0) setIsSpeaking(false);
        };

        setIsSpeaking(true);
        setLatency({ totalMs: Math.round(performance.now() - t0) });
        await new Promise<void>((resolve) => {
          const safetyTimer = setTimeout(() => {
            if (nativeResolversRef.current.has(uttId)) {
              nativeResolversRef.current.delete(uttId);
              if (nativeResolversRef.current.size === 0) setIsSpeaking(false);
              resolve();
            }
          }, Math.max(8000, text.length * 140));

          nativeResolversRef.current.set(uttId, () => {
            clearTimeout(safetyTimer);
            resolve();
          });

          if (window.VocaBridgeTTS?.speakWithId) {
            window.VocaBridgeTTS.speakWithId(uttId, text, effectiveLang, rate, pitch, interrupt);
          } else {
            window.VocaBridgeTTS?.speak(text, effectiveLang, rate, pitch);
          }
        });
        return "native-android";
      }

      // 3. Fallback: browser speechSynthesis
      setEngine("browser");
      setLatency({ totalMs: Math.round(performance.now() - t0) });
      await speakBrowser(text, lang);
      return "browser";
    },
    [demoMode, voiceId, speakBrowser, onAudioCreated, rate, pitch]
  );

  const stop = useCallback(() => {
    if (typeof window !== "undefined" && window.VocaBridgeTTS?.isAvailable()) {
      window.VocaBridgeTTS.stop();
    }
    nativeResolversRef.current.forEach((resolveFn) => resolveFn());
    nativeResolversRef.current.clear();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    setIsSpeaking(false);
  }, []);

  return { speak, stop, isSpeaking, ttsError, isLanguageAvailable, latency, engine, demoMode };
}
