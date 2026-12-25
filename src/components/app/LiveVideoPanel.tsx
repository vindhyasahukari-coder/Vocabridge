"use client";

import { useEffect, useRef, useState } from "react";
import { VideoOff, Hand, Send, AlertCircle, Maximize2, Minimize2 } from "lucide-react";
import {
  classifyHandLandmarks,
  TemporalSignBuffer,
  type HandLandmark,
} from "@/lib/signRecognizer";

interface Props {
  localVideoStream: MediaStream | null;
  remoteVideoStream: MediaStream | null;
  isVideoOn: boolean;
  videoError: string | null;
  enableGestures?: boolean;
  lang?: string;
  onStopVideo: () => void;
  onSendGesture?: (text: string) => void;
}

export function LiveVideoPanel({
  localVideoStream,
  remoteVideoStream,
  isVideoOn,
  videoError,
  enableGestures = false,
  lang = "en",
  onStopVideo,
  onSendGesture,
}: Props) {
  const activeLang = (lang === "te" || lang === "hi" ? lang : "en") as "en" | "te" | "hi";
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const temporalRef = useRef<TemporalSignBuffer>(new TemporalSignBuffer());
  const landmarkerRef = useRef<{
    detectForVideo: (video: HTMLVideoElement, ts: number) => { landmarks?: HandLandmark[][] };
    close?: () => void;
  } | null>(null);

  const [detectedSign, setDetectedSign] = useState<string | null>(null);
  const [gestureActive, setGestureActive] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);

  useEffect(() => {
    const el = localVideoRef.current;
    if (el) {
      el.srcObject = localVideoStream;
      if (localVideoStream) {
        void el.play().catch(() => {});
      }
    }
  }, [localVideoStream, remoteVideoStream, fullScreen]);

  useEffect(() => {
    const el = remoteVideoRef.current;
    if (el) {
      el.srcObject = remoteVideoStream;
      if (remoteVideoStream) {
        void el.play().catch(() => {});
      }
    }
  }, [remoteVideoStream, fullScreen]);

  // Throttled on-device gesture detection on the SAME single local video element
  useEffect(() => {
    const buffer = temporalRef.current;
    if (!enableGestures || !isVideoOn || !localVideoStream) {
      buffer.reset();
      return;
    }

    let cancelled = false;
    let rafId: number | null = null;
    let lastTs = 0;

    async function initAndLoop() {
      try {
        if (!landmarkerRef.current) {
          const vision = await import("@mediapipe/tasks-vision");
          const fileset = await vision.FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm"
          );
          if (cancelled) return;
          landmarkerRef.current = await vision.HandLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
              delegate: "GPU",
            },
            runningMode: "VIDEO",
            numHands: 1,
          });
        }
        if (cancelled) return;
        setGestureActive(true);

        const tick = (now: number) => {
          if (cancelled) return;
          const vid = localVideoRef.current;
          if (vid && vid.readyState >= 2 && now - lastTs >= 200) {
            lastTs = now;
            try {
              const res = landmarkerRef.current?.detectForVideo(vid, now);
              const hands = res?.landmarks ?? [];
              const frameRes = classifyHandLandmarks(hands, activeLang);
              const stable = buffer.push(frameRes);
              if (stable && stable.status === "recognized" && stable.text) {
                setDetectedSign(stable.text);
              }
            } catch {
              // Ignore single-frame detection errors
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        // Gesture model unavailable (e.g. offline first load); video still works normally
        if (!cancelled) setGestureActive(false);
      }
    }

    void initAndLoop();

    return () => {
      cancelled = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      setGestureActive(false);
      setDetectedSign(null);
      buffer.reset();
    };
  }, [enableGestures, isVideoOn, localVideoStream, activeLang]);

  useEffect(() => {
    return () => {
      landmarkerRef.current?.close?.();
      landmarkerRef.current = null;
    };
  }, []);

  if (!isVideoOn && !remoteVideoStream && !videoError) return null;

  const mainIsRemote = Boolean(remoteVideoStream);

  return (
    <section
      className={
        fullScreen
          ? "fixed inset-0 z-40 bg-black flex flex-col"
          : "rounded-2xl overflow-hidden bg-[#0D0F12] border border-[#E5E7EB] dark:border-neutral-800"
      }
      aria-label="Live video call"
    >
      <div
        className={
          fullScreen
            ? "relative flex-1 w-full bg-black flex items-center justify-center overflow-hidden"
            : "relative aspect-video max-h-[260px] w-full bg-black flex items-center justify-center overflow-hidden"
        }
      >
        {mainIsRemote ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />
        ) : localVideoStream ? (
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover -scale-x-100"
          />
        ) : (
          <p className="text-xs text-neutral-400">Starting camera…</p>
        )}

        {/* Small PiP when both video streams are active */}
        {mainIsRemote && localVideoStream && (
          <div
            className={
              fullScreen
                ? "absolute bottom-24 right-4 w-24 h-36 rounded-2xl overflow-hidden border-2 border-white/80 shadow-xl bg-black"
                : "absolute bottom-2.5 right-2.5 w-20 h-28 rounded-xl overflow-hidden border-2 border-white/80 shadow-lg bg-black"
            }
          >
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover -scale-x-100"
            />
          </div>
        )}

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="rounded-full bg-black/65 text-white px-2.5 py-1 text-[11px] font-medium backdrop-blur-sm">
            {mainIsRemote ? "Partner Video" : "Your Camera"}
          </span>
          {enableGestures && gestureActive && (
            <span className="rounded-full bg-teal-600/90 text-white px-2.5 py-1 text-[11px] font-medium inline-flex items-center gap-1">
              <Hand className="h-3 w-3" aria-hidden="true" />
              Gestures On
            </span>
          )}
        </div>

        <div className="absolute top-3 right-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFullScreen((f) => !f)}
            className="h-8 px-2.5 rounded-full bg-black/65 hover:bg-black/80 text-white text-xs font-semibold inline-flex items-center gap-1 backdrop-blur-sm"
            aria-label={fullScreen ? "Exit full screen" : "Full screen video"}
          >
            {fullScreen ? <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" /> : <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
          {isVideoOn && (
            <button
              type="button"
              onClick={() => {
                setFullScreen(false);
                onStopVideo();
              }}
              className="h-8 px-3 rounded-full bg-red-600/90 hover:bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              aria-label="Turn off video"
            >
              <VideoOff className="h-3.5 w-3.5" aria-hidden="true" />
              Off
            </button>
          )}
        </div>
      </div>

      {videoError && (
        <div className="px-3.5 py-2 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-xs flex items-center gap-2">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{videoError}</span>
        </div>
      )}

      {/* Detected gesture caption chip directly underneath the video */}
      {enableGestures && detectedSign && onSendGesture && (
        <div className="px-3.5 py-2.5 bg-white dark:bg-[#14171C] border-t border-[#E5E7EB] dark:border-neutral-800 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Gesture Detected (tap to send)
            </span>
            <p className="text-sm font-bold text-[#0B1D30] dark:text-white truncate">
              {detectedSign}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setDetectedSign(null)}
              className="px-2.5 py-1.5 rounded-lg text-xs text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              Dismiss
            </button>
            <button
              type="button"
              onClick={() => {
                onSendGesture(detectedSign);
                setDetectedSign(null);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0B1D30] dark:bg-teal-600 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Send
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
