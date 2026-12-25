"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  Camera,
  Hand,
  Square,
  Send,
  Volume2,
  Trash2,
  AlertCircle,
  ShieldCheck,
  HelpCircle,
  ArrowLeft,
} from "lucide-react";
import {
  SUPPORTED_SIGNS,
  classifyHandLandmarks,
  TemporalSignBuffer,
  type HandLandmark,
  type SignRecognitionResult,
} from "@/lib/signRecognizer";

interface Props {
  lang: string;
  isConnected: boolean;
  isSpeaking: boolean;
  onConfirmAndSend: (text: string) => void;
  onSpeakLocally?: (text: string) => void;
  onBack?: () => void;
}

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export function SignToTextPanel({
  lang,
  isConnected,
  isSpeaking,
  onConfirmAndSend,
  onSpeakLocally,
  onBack,
}: Props) {
  const activeLang = (lang === "te" || lang === "hi" ? lang : "en") as "en" | "te" | "hi";
  const [cameraActive, setCameraActive] = useState(false);
  const [modelLoading, setModelLoading] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [liveResult, setLiveResult] = useState<SignRecognitionResult>({
    status: "no-hand",
    confidence: 0,
    message: "Tap Start Camera to begin.",
  });
  const [draftText, setDraftText] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastInferTsRef = useRef<number>(0);
  const temporalRef = useRef<TemporalSignBuffer>(new TemporalSignBuffer());
  const landmarkerRef = useRef<{
    detectForVideo: (video: HTMLVideoElement, ts: number) => { landmarks?: HandLandmark[][] };
    close?: () => void;
  } | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    temporalRef.current.reset();
    if (overlayCanvasRef.current) {
      const ctx = overlayCanvasRef.current.getContext("2d");
      ctx?.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
    }
    setCameraActive(false);
    setModelLoading(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      landmarkerRef.current?.close?.();
      landmarkerRef.current = null;
    };
  }, [stopCamera]);

  const drawLandmarks = (hands: HandLandmark[][]) => {
    const canvas = overlayCanvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const hand of hands) {
      ctx.strokeStyle = "#14b8a6";
      ctx.lineWidth = 3;
      for (const [a, b] of HAND_CONNECTIONS) {
        const pa = hand[a];
        const pb = hand[b];
        if (!pa || !pb) continue;
        ctx.beginPath();
        ctx.moveTo(pa.x * canvas.width, pa.y * canvas.height);
        ctx.lineTo(pb.x * canvas.width, pb.y * canvas.height);
        ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      for (const pt of hand) {
        ctx.beginPath();
        ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  const startCamera = async () => {
    setCameraError(null);
    const sttBridge = (window as unknown as {
      VocaBridgeSTT?: { hasCameraPermission?: () => boolean; requestCameraPermission?: () => void };
    }).VocaBridgeSTT;

    if (sttBridge?.hasCameraPermission && !sttBridge.hasCameraPermission()) {
      sttBridge.requestCameraPermission?.();
      setCameraError("Please allow Camera permission in the Android prompt, then tap Start Camera again.");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Front camera is unavailable on this device. You can still type or use Quick Phrases.");
      return;
    }

    setModelLoading(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "user" }, width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 60);

      if (!landmarkerRef.current) {
        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks("/mediapipe/wasm");
        landmarkerRef.current = await vision.HandLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath: "/mediapipe/hand_landmarker.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numHands: 2,
          minHandDetectionConfidence: 0.6,
          minHandPresenceConfidence: 0.6,
          minTrackingConfidence: 0.55,
        });
      }
      setModelLoading(false);

      const loop = (now: number) => {
        if (!streamRef.current || !videoRef.current) return;
        const video = videoRef.current;
        // Throttle to ~10 FPS to keep CPU/battery lightweight on ordinary phones
        if (now - lastInferTsRef.current >= 100 && video.readyState >= 2 && video.videoWidth > 0 && landmarkerRef.current) {
          lastInferTsRef.current = now;
          try {
            const res = landmarkerRef.current.detectForVideo(video, now);
            const hands = res.landmarks ?? [];
            drawLandmarks(hands);
            const raw = classifyHandLandmarks(hands, activeLang);
            const smoothed = temporalRef.current.push(raw);
            setLiveResult(smoothed);
            if (smoothed.status === "recognized" && smoothed.text) {
              setDraftText((prev) => (prev === smoothed.text ? prev : smoothed.text!));
            }
          } catch {
            // Keep camera running gracefully if single frame fails
          }
        }
        if (streamRef.current) {
          rafRef.current = requestAnimationFrame(loop);
        }
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      stopCamera();
      setCameraError("Camera permission denied or model failed to load. Allow Camera access in Android App Settings, or use typing/Quick Phrases.");
    }
  };

  return (
    <div className="space-y-3" aria-label="Sign to Text workspace">
      {/* Header & Back */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onBack();
              }}
              className="min-h-[44px] px-2.5 inline-flex items-center gap-1 rounded-xl text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
          )}
          <div>
            <h2 className="text-sm font-bold text-[#0b0b0c] dark:text-white flex items-center gap-1.5">
              <Hand className="h-4 w-4 text-brand-500" aria-hidden="true" />
              Sign to Text (Prototype)
            </h2>
            <p className="text-[11px] text-neutral-500">
              On-device hand recognition (8 basic signs). Video never leaves your phone.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="min-h-[44px] px-3 btn-ghost text-xs inline-flex items-center gap-1"
          aria-expanded={showGuide}
        >
          <HelpCircle className="h-4 w-4" aria-hidden="true" />
          Signs ({SUPPORTED_SIGNS.length})
        </button>
      </div>

      {/* Privacy & Guidance Notice */}
      {!cameraActive && (
        <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-3.5 space-y-2 text-xs text-neutral-600 dark:text-neutral-300">
          <p className="font-semibold text-[#0b0b0c] dark:text-white flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-emerald-500 shrink-0" aria-hidden="true" />
            How to position your hands
          </p>
          <p>
            Hold your phone steady in good lighting and keep your hands inside the camera frame at chest-to-shoulder height.
          </p>
          {onSpeakLocally && !isConnected && (
            <button
              type="button"
              onClick={() =>
                onSpeakLocally(
                  "Hold your phone steady in good lighting and keep your hands inside the camera frame."
                )
              }
              className="btn-ghost px-2.5 py-1.5 text-xs text-brand-600 dark:text-brand-400 inline-flex items-center gap-1"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              Listen to instructions
            </button>
          )}
        </div>
      )}

      {/* Supported Signs Reference */}
      {showGuide && (
        <div className="rounded-2xl border border-brand-200 dark:border-brand-800 bg-brand-50/40 dark:bg-brand-950/20 p-3 space-y-2">
          <p className="text-xs font-bold text-[#0b0b0c] dark:text-white">
            Supported Prototype Vocabulary (Not full ISL translation)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {SUPPORTED_SIGNS.map((s) => (
              <div key={s.id} className="rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-2.5 text-xs">
                <p className="font-bold text-[#0b0b0c] dark:text-white">{s.label}</p>
                <p className="text-neutral-500 text-[11px] mt-0.5">{s.howToSign}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Front Camera Preview + Landmark Overlay */}
      {cameraActive ? (
        <div className="space-y-2">
          <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3] max-h-72 mx-auto">
            <video
              ref={videoRef}
              className="w-full h-full object-cover -scale-x-100"
              playsInline
              muted
            />
            <canvas
              ref={overlayCanvasRef}
              className="absolute inset-0 w-full h-full object-cover -scale-x-100 pointer-events-none"
            />
            {/* Hand positioning guide box */}
            <div className="absolute inset-6 border-2 border-dashed border-white/40 rounded-2xl pointer-events-none" />
            <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-2">
              <span
                className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                  liveResult.status === "recognized"
                    ? "bg-emerald-600 text-white"
                    : liveResult.status === "uncertain"
                    ? "bg-amber-600 text-white"
                    : "bg-black/70 text-white"
                }`}
              >
                {modelLoading
                  ? "Loading on-device model…"
                  : liveResult.status === "recognized"
                  ? `${liveResult.message} (${Math.round(liveResult.confidence * 100)}%)`
                  : liveResult.message}
              </span>
              <button
                type="button"
                onClick={stopCamera}
                className="min-h-[40px] px-3 rounded-full bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1"
                aria-label="Stop camera"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                Stop
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => void startCamera()}
          disabled={modelLoading}
          className="w-full min-h-[52px] btn-primary justify-center text-sm font-semibold"
        >
          <Camera className="h-5 w-5" aria-hidden="true" />
          {modelLoading ? "Starting Camera & Model…" : "Start Sign Camera"}
        </button>
      )}

      {cameraError && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{cameraError}</span>
        </div>
      )}

      {/* Review, Edit & Confirm Box (never auto-sends uncertain signs) */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-3 space-y-2.5">
        <label htmlFor="sign-draft-input" className="block text-xs font-bold text-neutral-600 dark:text-neutral-300">
          Review &amp; Confirm Recognized Text
        </label>
        <textarea
          id="sign-draft-input"
          rows={2}
          value={draftText}
          onChange={(e) => setDraftText(e.target.value)}
          placeholder="Recognized sign text appears here. You can edit it before sending."
          className="input w-full text-base py-2"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!draftText.trim()}
            onClick={() => {
              const clean = draftText.trim();
              if (!clean) return;
              onConfirmAndSend(clean);
              setDraftText("");
            }}
            className="flex-1 min-h-[48px] btn-primary justify-center text-sm font-bold disabled:opacity-40"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {isConnected ? "Confirm & Send" : "Speak"}
          </button>

          {onSpeakLocally && isConnected && (
            <button
              type="button"
              disabled={!draftText.trim() || isSpeaking}
              onClick={() => onSpeakLocally(draftText.trim())}
              className="min-h-[48px] px-4 btn-secondary text-xs font-semibold disabled:opacity-40"
              aria-label="Preview speech locally"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              Speak Here
            </button>
          )}

          {draftText && (
            <button
              type="button"
              onClick={() => {
                setDraftText("");
                temporalRef.current.reset();
              }}
              className="min-h-[48px] min-w-[48px] btn-ghost text-red-500 justify-center"
              aria-label="Clear recognized text"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
