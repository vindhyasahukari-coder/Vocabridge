"use client";

import { useState } from "react";
import { Mic, MicOff, PhoneOff, Volume2, Radio, AlertCircle, Square, Send } from "lucide-react";
import type { PeerState } from "@/lib/usePeer";
import type { Utterance, SttState } from "@/lib/useSpeechRecognition";
import { PairingPanel } from "@/components/app/PairingPanel";

interface Props {
  peerState: PeerState;
  myPeerId: string | null;
  sessionCode: string | null;
  sessionToken: string;
  onJoinSession: (codeOrUrl: string, token?: string) => void;
  onEndCall: () => void;
  micMuted: boolean;
  onToggleMicMute: () => void;
  micPermission: "prompt" | "granted" | "denied";
  audioBlocked: boolean;
  onUnlockAudio: () => void;
  isListening: boolean;
  sttState: SttState;
  sttError: string | null;
  sttSupported: boolean;
  onStartListening: () => void;
  onStopListening: () => void;
  isSpeaking: boolean;
  ttsError: string | null;
  onStopSpeaking: () => void;
  onSendManualCaption: (text: string) => void;
  utterances: Utterance[];
  interim: string;
  captionLang?: string;
  onCaptionLangChange?: (lang: string) => void;
  receivedSpeech: Array<{ id: string; text: string; time: string; source?: "sign" | "text" | "picture" }>;
  error: string | null;
}

const CALL_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "te", label: "తెలుగు" },
  { code: "hi", label: "हिन्दी" },
];

export function PartnerDashboard({
  peerState,
  myPeerId,
  sessionCode,
  sessionToken,
  onJoinSession,
  onEndCall,
  micMuted,
  onToggleMicMute,
  micPermission,
  audioBlocked,
  onUnlockAudio,
  isListening,
  sttState,
  sttError,
  sttSupported,
  onStartListening,
  onStopListening,
  isSpeaking,
  ttsError,
  onStopSpeaking,
  onSendManualCaption,
  utterances,
  interim,
  captionLang = "en",
  onCaptionLangChange,
  receivedSpeech,
  error,
}: Props) {
  const [manualText, setManualText] = useState("");

  const sttStatusLabel =
    sttState === "waiting-permission"
      ? "Waiting for microphone permission"
      : sttState === "recognizing"
      ? "Recognizing speech…"
      : sttState === "listening"
      ? "Listening…"
      : sttState === "unavailable"
      ? "Recognition unavailable"
      : sttState === "error"
      ? "Recognition error"
      : sttSupported
      ? "Tap to start live captions"
      : "Speech recognition unavailable";

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualText.trim();
    if (!clean) return;
    onSendManualCaption(clean);
    setManualText("");
  };
  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin">
      <div className="max-w-3xl mx-auto px-4 py-5 space-y-4">
        {/* Connection Status Banner */}
        <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                peerState === "connected"
                  ? "bg-emerald-500 animate-pulse"
                  : peerState === "connecting"
                  ? "bg-amber-500 animate-pulse"
                  : "bg-neutral-400"
              }`}
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-bold text-[#0b0b0c] dark:text-white">
                {peerState === "connected"
                  ? "Connected to AAC Device"
                  : peerState === "connecting"
                  ? "Connecting to session…"
                  : "Conversation Partner Mode"}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {peerState === "connected"
                  ? "Speak naturally. Your speech is streamed & captioned to the AAC phone."
                  : "Ready to pair with an AAC device."}
              </p>
            </div>
          </div>

          {(peerState === "connected" || peerState === "connecting") && (
            <button
              onClick={onEndCall}
              className="btn-danger px-5 py-2.5 text-sm"
              aria-label="Disconnect from call"
            >
              <PhoneOff className="h-4 w-4" aria-hidden="true" />
              Disconnect
            </button>
          )}
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {audioBlocked && (
          <button
            onClick={onUnlockAudio}
            className="w-full btn-primary py-3 justify-center text-sm"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            Tap to Enable Call Speaker Audio
          </button>
        )}

        {/* Pairing Panel when idle or error */}
        {(peerState === "idle" || peerState === "error") && (
          <PairingPanel
            role="speaking"
            myPeerId={myPeerId}
            sessionCode={sessionCode}
            sessionToken={sessionToken}
            onJoinSession={onJoinSession}
            isConnecting={false}
          />
        )}

        {/* Microphone & Captions Controls when connected */}
        {peerState === "connected" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={onToggleMicMute}
              className={`card p-4 flex items-center justify-between gap-3 focus-ring ${
                micMuted ? "border-amber-300 dark:border-amber-700" : "border-emerald-300 dark:border-emerald-700"
              }`}
              aria-pressed={!micMuted}
            >
              <div className="flex items-center gap-3 text-left">
                <span className={`p-2.5 rounded-xl ${micMuted ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
                  {micMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </span>
                <div>
                  <p className="text-sm font-bold text-[#0b0b0c] dark:text-white">
                    {micMuted ? "Microphone Muted" : "Microphone Live"}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {micPermission === "denied" ? "Mic permission denied" : "Tap to toggle"}
                  </p>
                </div>
              </div>
            </button>

            <button
              onClick={isListening ? onStopListening : onStartListening}
              disabled={!sttSupported}
              className="card p-4 flex items-center justify-between gap-3 focus-ring disabled:opacity-50"
              aria-pressed={isListening}
            >
              <div className="flex items-center gap-3 text-left">
                <span className={`p-2.5 rounded-xl ${isListening ? "bg-brand-100 text-brand-700" : "bg-neutral-100 text-neutral-600"}`}>
                  <Radio className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[#0b0b0c] dark:text-white">
                    {isListening ? "Caption Relay On" : "Start Caption Relay"}
                  </p>
                  <p className="text-xs text-neutral-500">
                    {sttStatusLabel}
                  </p>
                </div>
              </div>
            </button>
          </div>
        )}

        {sttError && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{sttError}</span>
          </div>
        )}

        {ttsError && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{ttsError}</span>
          </div>
        )}

        {/* Speaking Language Selector for Live Captions */}
        {onCaptionLangChange && (
          <div className="card p-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
              Speaking Language:
            </span>
            <div className="flex items-center gap-1.5">
              {CALL_LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => onCaptionLangChange(l.code)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    captionLang === l.code
                      ? "bg-[#0B1D30] text-white border-[#0B1D30] dark:bg-teal-600 dark:border-teal-600"
                      : "bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Received Synthesized Speech from AAC Device */}
        <section className="card p-4 space-y-3" aria-label="Received speech from AAC user">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
              <Volume2 className="h-4 w-4 text-brand-500" aria-hidden="true" />
              AAC User&apos;s Voice
            </h2>
            <div className="flex items-center gap-2">
              {isSpeaking && (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="btn-danger px-3 py-1 text-xs"
                  aria-label="Stop speech output"
                >
                  <Square className="h-3 w-3" aria-hidden="true" />
                  Stop Speech
                </button>
              )}
              <span className="text-[11px] text-neutral-400">Native phone TTS</span>
            </div>
          </div>

          {receivedSpeech.length === 0 ? (
            <p className="text-sm text-neutral-400 italic py-4 text-center">
              Synthesized messages from the AAC device will appear and play here.
            </p>
          ) : (
            <ul className="space-y-2 max-h-56 overflow-y-auto scrollbar-thin" role="list">
              {receivedSpeech.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl bg-brand-50/70 dark:bg-brand-900/30 border border-brand-200/70 dark:border-brand-800 p-3"
                >
                  {item.source === "sign" && (
                    <span className="inline-block mb-1 rounded-full bg-brand-600 text-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                      Sign to Text
                    </span>
                  )}
                  <p className="text-sm font-medium text-[#0b0b0c] dark:text-white">{item.text}</p>
                  <span className="text-[10px] text-neutral-400">{item.time}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Your Live Captions */}
        <section className="card p-4 space-y-2" aria-label="Your spoken captions">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-500">
              Your Live Captions (sent to AAC device)
            </h2>
            {!sttSupported && (
              <span className="text-[11px] text-amber-600 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" /> Web Speech unsupported
              </span>
            )}
          </div>
          <div className="max-h-40 overflow-y-auto space-y-1.5 text-sm">
            {utterances.length === 0 && !interim ? (
              <p className="text-xs text-neutral-400 italic">
                Speak into your microphone to send live captions.
              </p>
            ) : (
              <>
                {utterances.map((u) => (
                  <p key={u.id} className="text-neutral-700 dark:text-neutral-200">
                    {u.text}
                  </p>
                ))}
                {interim && <p className="text-neutral-400 italic">{interim}</p>}
              </>
            )}
          </div>

          {peerState === "connected" && (
            <form onSubmit={handleManualSubmit} className="flex gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
              <input
                type="text"
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder="Type a caption manually if mic/STT is unavailable…"
                className="input flex-1 text-sm py-2"
                aria-label="Manual caption fallback"
              />
              <button
                type="submit"
                disabled={!manualText.trim()}
                className="btn-primary px-3.5 py-2 text-xs disabled:opacity-40"
                aria-label="Send manual caption"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Send
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
