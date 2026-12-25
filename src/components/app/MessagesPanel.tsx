"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Volume2, Trash2, MessageCircle, CheckCheck, Lock, ShieldCheck } from "lucide-react";
import type { PeerState } from "@/lib/usePeer";

export interface ChatMessage {
  id: string;
  text: string;
  direction: "sent" | "received";
  senderName?: string;
  timestamp: number;
}

interface Props {
  messages: ChatMessage[];
  peerState: PeerState;
  contactLabel?: string;
  isEncrypted?: boolean;
  lang?: string;
  onSend: (text: string) => void;
  onSpeak?: (text: string) => void;
  onClear?: () => void;
  onGoToPair?: () => void;
}

const MSG_LABELS: Record<
  "en" | "te" | "hi",
  {
    connected: string;
    waiting: string;
    clear: string;
    emptyTitle: string;
    emptyConnected: string;
    emptyDisconnected: string;
    you: string;
    partner: string;
  }
> = {
  en: {
    connected: "Connected · Live Messages",
    waiting: "Waiting for connection",
    clear: "Clear",
    emptyTitle: "No messages yet",
    emptyConnected: "Type a message below to send it directly to the other phone.",
    emptyDisconnected: "Connect both phones first. Once connected, you can send messages live like WhatsApp.",
    you: "You",
    partner: "Partner",
  },
  te: {
    connected: "కనెక్ట్ అయింది · లైవ్ సందేశాలు",
    waiting: "కనెక్షన్ కోసం వేచి ఉంది",
    clear: "తొలగించు",
    emptyTitle: "ఇంకా సందేశాలు లేవు",
    emptyConnected: "మరొక ఫోన్‌కు నేరుగా పంపడానికి క్రింద సందేశం టైప్ చేయండి.",
    emptyDisconnected: "ముందు రెండు ఫోన్లను కనెక్ట్ చేయండి. తర్వాత WhatsApp లాగా సందేశాలు పంపవచ్చు.",
    you: "మీరు",
    partner: "అవతలి వారు",
  },
  hi: {
    connected: "कनेक्टेड · लाइव संदेश",
    waiting: "कनेक्शन की प्रतीक्षा है",
    clear: "साफ़ करें",
    emptyTitle: "अभी कोई संदेश नहीं है",
    emptyConnected: "दूसरे फ़ोन पर सीधे भेजने के लिए नीचे संदेश लिखें।",
    emptyDisconnected: "पहले दोनों फ़ोन कनेक्ट करें। उसके बाद WhatsApp की तरह लाइव संदेश भेज सकते हैं।",
    you: "आप",
    partner: "साथी",
  },
};

export function MessagesPanel({
  messages,
  peerState,
  contactLabel,
  isEncrypted = false,
  lang = "en",
  onSend,
  onSpeak,
  onClear,
  onGoToPair,
}: Props) {
  const ml = MSG_LABELS[(lang === "te" || lang === "hi" ? lang : "en") as "en" | "te" | "hi"];
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const isConnected = peerState === "connected";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isConnected) return;
    const clean = draft.trim();
    if (!clean) return;
    onSend(clean);
    setDraft("");
  };

  return (
    <section
      className="rounded-xl bg-white dark:bg-[#14171C] border border-[#E5E7EB] dark:border-neutral-800 flex flex-col flex-1 min-h-[340px] max-h-[calc(100dvh-13rem)] overflow-hidden"
      aria-label="Live messages"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#E5E7EB] dark:border-neutral-800">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              peerState === "connected" ? "bg-emerald-500 animate-pulse" : "bg-neutral-400"
            }`}
            aria-hidden="true"
          />
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-[#0B1D30] dark:text-white">
              {isConnected ? (contactLabel || ml.connected) : (contactLabel || ml.waiting)}
            </span>
            {isConnected && (
              <span className="text-[10px] text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                {isEncrypted ? "End-to-end encrypted (AES-256-GCM)" : "Private WebRTC session"}
              </span>
            )}
          </div>
        </div>
        {messages.length > 0 && onClear && (
          <button
            type="button"
            onClick={onClear}
            className="min-h-[34px] px-2 rounded-lg text-xs text-neutral-500 hover:text-red-600 inline-flex items-center gap-1"
            aria-label="Clear messages"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            {ml.clear}
          </button>
        )}
      </div>

      {/* Thread */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 scrollbar-thin">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-10 gap-2 text-neutral-400">
            <MessageCircle className="h-7 w-7 opacity-60" aria-hidden="true" />
            <p className="text-sm font-medium">{ml.emptyTitle}</p>
            <p className="text-xs max-w-xs">
              {isConnected ? ml.emptyConnected : ml.emptyDisconnected}
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const isSent = m.direction === "sent";
            const timeStr = new Date(m.timestamp).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });
            return (
              <div key={m.id} className={`flex flex-col ${isSent ? "items-end" : "items-start"}`}>
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-[11px] font-semibold text-neutral-400">
                    {isSent ? ml.you : m.senderName || ml.partner}
                  </span>
                  <span className="text-[10px] text-neutral-400">{timeStr}</span>
                </div>
                <div className={`flex items-end gap-1.5 max-w-[88%] ${isSent ? "flex-row-reverse" : "flex-row"}`}>
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed break-words ${
                      isSent
                        ? "bg-[#0B1D30] text-white dark:bg-teal-700 rounded-br-md"
                        : "bg-neutral-100 text-[#0B1D30] dark:bg-neutral-800 dark:text-white rounded-bl-md"
                    }`}
                  >
                    <p>{m.text}</p>
                    {isSent && (
                      <div className="flex justify-end mt-1">
                        <CheckCheck className="h-3.5 w-3.5 text-teal-300" aria-label="Sent" />
                      </div>
                    )}
                  </div>
                  {!isSent && onSpeak && (
                    <button
                      type="button"
                      onClick={() => onSpeak(m.text)}
                      className="h-8 w-8 rounded-full shrink-0 inline-flex items-center justify-center text-neutral-500 hover:text-teal-600 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                      aria-label="Read message aloud"
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer (enabled only when both devices are connected) */}
      {!isConnected && (
        <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-t border-amber-200/80 dark:border-amber-800/60 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Connect both devices to message without calling.</span>
          </div>
          {onGoToPair && (
            <button
              type="button"
              onClick={onGoToPair}
              className="px-3 py-1 rounded-lg bg-[#0B1D30] dark:bg-teal-600 text-white text-[11px] font-semibold shrink-0"
            >
              Connect
            </button>
          )}
        </div>
      )}
      <form
        onSubmit={handleSubmit}
        className="px-3 py-2.5 border-t border-[#E5E7EB] dark:border-neutral-800 bg-neutral-50/70 dark:bg-neutral-900/60 flex items-center gap-2"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={!isConnected}
          placeholder={isConnected ? "Message" : "Connect to send messages…"}
          className="input rounded-full py-2.5 px-4 text-sm flex-1 bg-white dark:bg-[#14171C] border-[#E5E7EB] dark:border-neutral-700 disabled:opacity-55 disabled:cursor-not-allowed"
          aria-label="Message input"
        />
        <button
          type="submit"
          disabled={!isConnected || !draft.trim()}
          className="h-10 w-10 rounded-full bg-[#0B1D30] dark:bg-teal-600 text-white inline-flex items-center justify-center disabled:opacity-40 shrink-0"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
        </button>
      </form>
    </section>
  );
}
