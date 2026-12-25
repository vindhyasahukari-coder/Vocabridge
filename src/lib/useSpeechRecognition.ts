/**
 * /lib/useSpeechRecognition.ts
 * Browser Web Speech API STT hook — live captions from microphone.
 * Falls back gracefully when recognition is unsupported.
 */
"use client";

import { useEffect, useRef, useState, useCallback, useSyncExternalStore } from "react";

export interface Utterance {
  id: string;
  text: string;
  isFinal: boolean;
  timestamp: number;
}

export type SttState =
  | "idle"
  | "waiting-permission"
  | "listening"
  | "recognizing"
  | "unavailable"
  | "error";

export interface UseSpeechRecognitionResult {
  utterances: Utterance[];
  interim: string;
  isListening: boolean;
  sttState: SttState;
  sttError: string | null;
  supported: boolean;
  startListening: () => void;
  stopListening: () => void;
  pushExternalUtterance: (text: string, isFinal: boolean) => void;
  clearUtterances: () => void;
}

interface SpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

declare global {
  interface Window {
    VocaBridgeSTT?: {
      isAvailable: () => boolean;
      hasMicPermission: () => boolean;
      requestMicPermission: () => void;
      requestCameraPermission: () => void;
      startListening: (bcp47: string) => void;
      stopListening: () => void;
    };
    __vbOnSttResult?: (text: string, isFinal: boolean) => void;
    __vbOnSttError?: (code: string) => void;
    __vbOnSttState?: (state: "listening" | "recognizing" | "idle") => void;
    __vbOnMicPermissionGranted?: () => void;
  }
}

function mapSttErrorMessage(code: string): { state: SttState; message: string } {
  switch (code) {
    case "mic-permission-required":
    case "permission-denied":
    case "not-allowed":
      return {
        state: "waiting-permission",
        message: "Microphone permission is required for live captions. Use manual text below or grant microphone access.",
      };
    case "stt-unavailable":
      return {
        state: "unavailable",
        message: "Speech recognition service is unavailable on this device. Use manual text input instead.",
      };
    case "network-error":
    case "network-timeout":
    case "network":
      return {
        state: "error",
        message: "Speech recognition network error. Check your connection or type captions manually.",
      };
    case "no-match":
    case "speech-timeout":
    case "no-speech":
      return {
        state: "idle",
        message: "No speech detected. Tap Start Listening when ready to speak.",
      };
    default:
      return {
        state: "error",
        message: `Speech recognition stopped (${code}).`,
      };
  }
}

function getSpeechRecognitionClass(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

const emptySubscribe = () => () => {};

export function useSpeechRecognition(lang = "en-IN"): UseSpeechRecognitionResult {
  const recogRef = useRef<SpeechRecognitionInstance | null>(null);
  const startListeningRef = useRef<() => void>(() => {});
  const keepListeningRef = useRef(false);
  const isListeningRef = useRef(false);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [utterances, setUtterances] = useState<Utterance[]>([]);
  const [interim, setInterim] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [sttState, setSttState] = useState<SttState>("idle");
  const [sttError, setSttError] = useState<string | null>(null);
  const supported = useSyncExternalStore(
    emptySubscribe,
    () => Boolean(getSpeechRecognitionClass() || window.VocaBridgeSTT?.isAvailable()),
    () => false
  );

  useEffect(() => {
    const handleVisibilityOrHide = () => {
      if (document.hidden && isListeningRef.current) {
        if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
        keepListeningRef.current = false;
        isListeningRef.current = false;
        setIsListening(false);
        setSttState("idle");
        if (typeof window !== "undefined" && window.VocaBridgeSTT?.isAvailable()) {
          window.VocaBridgeSTT.stopListening();
        }
        recogRef.current?.abort();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityOrHide);
    window.addEventListener("pagehide", handleVisibilityOrHide);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityOrHide);
      window.removeEventListener("pagehide", handleVisibilityOrHide);
      if (typeof window !== "undefined") {
        window.__vbOnSttResult = undefined;
        window.__vbOnSttError = undefined;
        window.__vbOnSttState = undefined;
        window.__vbOnMicPermissionGranted = undefined;
      }
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      keepListeningRef.current = false;
      isListeningRef.current = false;
      if (typeof window !== "undefined" && window.VocaBridgeSTT?.isAvailable()) {
        window.VocaBridgeSTT.stopListening();
      }
      recogRef.current?.abort();
    };
  }, []);

  const startListening = useCallback(() => {
    if (isListeningRef.current && keepListeningRef.current) return;
    setSttError(null);
    if (typeof window !== "undefined" && window.VocaBridgeSTT?.isAvailable()) {
      if (!window.VocaBridgeSTT.hasMicPermission()) {
        setSttState("waiting-permission");
        setSttError("Waiting for microphone permission...");
        window.__vbOnMicPermissionGranted = () => {
          window.__vbOnMicPermissionGranted = undefined;
          startListeningRef.current();
        };
        window.VocaBridgeSTT.requestMicPermission();
        return;
      }
      keepListeningRef.current = true;
      isListeningRef.current = true;
      window.__vbOnSttState = (st) => {
        setSttState(st);
        if (st === "idle" && !keepListeningRef.current) {
          isListeningRef.current = false;
          setIsListening(false);
        } else if (st === "listening" || st === "recognizing") {
          isListeningRef.current = true;
          setIsListening(true);
        }
      };
      window.__vbOnSttResult = (text: string, isFinal: boolean) => {
        const clean = text.trim();
        if (!clean) return;
        if (isFinal) {
          setUtterances((prev) => [
            ...prev,
            { id: `nat-${Date.now()}-${Math.random()}`, text: clean, isFinal: true, timestamp: Date.now() },
          ]);
          setInterim("");
        } else {
          setInterim(clean);
        }
      };
      window.__vbOnSttError = (code: string) => {
        const mapped = mapSttErrorMessage(code);
        keepListeningRef.current = false;
        isListeningRef.current = false;
        setIsListening(false);
        setSttState(mapped.state);
        setSttError(mapped.message);
      };
      setIsListening(true);
      setSttState("listening");
      window.VocaBridgeSTT.startListening(lang);
      return;
    }

    const SpeechRecognitionImpl = getSpeechRecognitionClass();

    if (!SpeechRecognitionImpl) {
      setSttState("unavailable");
      setSttError("Speech recognition is not supported on this device.");
      return;
    }

    keepListeningRef.current = true;
    isListeningRef.current = true;
    const recog = new SpeechRecognitionImpl();
    recog.lang = lang;
    recog.continuous = true;
    recog.interimResults = true;
    recog.maxAlternatives = 1;
    recogRef.current = recog;

    recog.onstart = () => {
      isListeningRef.current = true;
      setIsListening(true);
      setSttState("listening");
    };
    recog.onend = () => {
      if (keepListeningRef.current) {
        if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
        restartTimerRef.current = setTimeout(() => {
          if (!keepListeningRef.current) return;
          try {
            recog.start();
          } catch {
            // Ignore if already started
          }
        }, 300);
        return;
      }
      isListeningRef.current = false;
      setIsListening(false);
      setSttState((prev) => (prev === "error" || prev === "waiting-permission" ? prev : "idle"));
    };
    recog.onerror = (e: { error: string }) => {
      if ((e.error === "no-speech" || e.error === "aborted") && keepListeningRef.current) {
        return;
      }
      const mapped = mapSttErrorMessage(e.error);
      keepListeningRef.current = false;
      isListeningRef.current = false;
      setIsListening(false);
      setSttState(mapped.state);
      setSttError(mapped.message);
    };

    recog.onresult = (event: SpeechRecognitionEvent) => {
      let interimText = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0].transcript;
        if (result.isFinal) {
          setUtterances((prev) => [
            ...prev,
            {
              id: `u-${Date.now()}-${Math.random()}`,
              text: transcript.trim(),
              isFinal: true,
              timestamp: Date.now(),
            },
          ]);
          setInterim("");
        } else {
          interimText += transcript;
        }
      }
      if (interimText) setInterim(interimText);
    };

    try {
      recog.start();
    } catch {
      // Ignore duplicate start
    }
  }, [lang]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  // If the caption language changes while actively listening, restart recognizer in the new language
  const prevLangRef = useRef(lang);
  useEffect(() => {
    if (prevLangRef.current === lang) return;
    prevLangRef.current = lang;
    if (!isListeningRef.current || !keepListeningRef.current) return;
    if (typeof window !== "undefined" && window.VocaBridgeSTT?.isAvailable()) {
      window.VocaBridgeSTT.stopListening();
      const timer = setTimeout(() => {
        if (keepListeningRef.current) startListeningRef.current();
      }, 150);
      return () => clearTimeout(timer);
    }
    if (recogRef.current) {
      recogRef.current.abort();
      const timer = setTimeout(() => {
        if (keepListeningRef.current) startListeningRef.current();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [lang]);

  const stopListening = useCallback(() => {
    keepListeningRef.current = false;
    isListeningRef.current = false;
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    if (typeof window !== "undefined" && window.VocaBridgeSTT?.isAvailable()) {
      window.VocaBridgeSTT.stopListening();
    }
    try {
      recogRef.current?.stop();
    } catch {
      // Ignore
    }
    setIsListening(false);
    setSttState("idle");
    setInterim("");
  }, []);

  const pushExternalUtterance = useCallback((text: string, isFinal: boolean) => {
    const clean = text.trim();
    if (!clean) return;
    if (isFinal) {
      const now = Date.now();
      setUtterances((prev) => {
        const last = prev[prev.length - 1];
        // Ignore exact duplicate final captions fired within 1.5s (e.g. double send/STT event)
        if (last && last.isFinal && last.text === clean && now - last.timestamp < 1500) {
          return prev;
        }
        return [
          ...prev,
          {
            id: `ext-${now}-${Math.random()}`,
            text: clean,
            isFinal: true,
            timestamp: now,
          },
        ];
      });
      setInterim("");
    } else {
      setInterim(clean);
    }
  }, []);

  const clearUtterances = useCallback(() => {
    setUtterances([]);
    setInterim("");
  }, []);

  return { utterances, interim, isListening, sttState, sttError, supported, startListening, stopListening, pushExternalUtterance, clearUtterances };
}
