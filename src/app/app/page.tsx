"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import {
  Volume2, Copy, Check, Trash2, History, Users, Settings2, Home, PhoneCall, ArrowLeft,
  MessageSquareText, Hand, LayoutGrid, ChevronRight, HelpCircle, Phone, Grid2X2, Globe, Video, VideoOff, MessageCircle,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { usePeer, type CallRole, type RelayMessage } from "@/lib/usePeer";
import { useSpeechRecognition } from "@/lib/useSpeechRecognition";
import { useTTS } from "@/lib/useTTS";
import { LANGUAGES, DEFAULT_QUICK_PHRASES } from "@/lib/content";
import { getUIStrings } from "@/lib/i18n";
import { analyzeIntentLock, detectAmbiguity, expandShorthandLocally, type IntentLockAnalysis } from "@/lib/intentLock";
import { generateContextualSuggestions } from "@/lib/contextPulse";
import { translateCaptionText, type CaptionDisplayLang } from "@/lib/translate";
import {
  generateE2EEKeyPair,
  deriveSharedAesKey,
  encryptText,
  decryptText,
} from "@/lib/e2ee";
import { getSupabaseClient } from "@/lib/supabase";
import { registerNativePushListener, sendIncomingCallPush } from "@/lib/pushNotifications";
import { CaptionsPanel } from "@/components/app/CaptionsPanel";
import { SuggestedReplies } from "@/components/app/SuggestedReplies";
import { ComposePanel } from "@/components/app/ComposePanel";
import { QuickPhrases } from "@/components/app/QuickPhrases";
import { EmergencyButton } from "@/components/app/EmergencyButton";
import { PartnerDashboard } from "@/components/app/PartnerDashboard";
import { VisualTapBoard } from "@/components/app/VisualTapBoard";
import { IncomingCallModal } from "@/components/app/IncomingCallModal";
import { AuthWelcome } from "@/components/app/AuthWelcome";
import { AccountSetup, type UserProfile } from "@/components/app/AccountSetup";
import { WalkthroughModal } from "@/components/app/WalkthroughModal";
import { ScreenLayout } from "@/components/app/ScreenLayout";
import { MessagesPanel, type ChatMessage } from "@/components/app/MessagesPanel";

const PairingPanel = dynamic(
  () => import("@/components/app/PairingPanel").then((m) => m.PairingPanel),
  { ssr: false }
);
const SignToTextPanel = dynamic(
  () => import("@/components/app/SignToTextPanel").then((m) => m.SignToTextPanel),
  { ssr: false }
);
const LiveVideoPanel = dynamic(
  () => import("@/components/app/LiveVideoPanel").then((m) => m.LiveVideoPanel),
  { ssr: false }
);

export type AuthStatus = "INITIALIZING" | "UNAUTHENTICATED" | "AUTHENTICATED" | "GUEST";

export type ScreenId =
  | "home"
  | "contacts"
  | "calls"
  | "history"
  | "tools"
  | "type-to-speak"
  | "quick-phrases"
  | "picture-board"
  | "sign-to-text"
  | "speech-to-captions"
  | "messages"
  | "active-call";

const PRIMARY_TABS = new Set<ScreenId>(["home", "contacts", "calls", "history"]);

const EMERGENCY_TEXT =
  "I cannot speak. This is an emergency. Please stay on the line.";

interface SpokenEntry {
  id: string;
  text: string;
  time: string;
}

function readStoredSettings() {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("vb-settings");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function readStoredProfile(): UserProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("vb-profile");
    return raw ? (JSON.parse(raw) as UserProfile) : null;
  } catch {
    return null;
  }
}

function getInitialRole(): CallRole | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const urlRole = params.get("role");
  const urlPeer = params.get("peer");
  if (urlRole === "nonspeaking") return "nonspeaking";
  if (urlRole === "speaking" || urlPeer) return "speaking";
  return readStoredProfile()?.role ?? null;
}

export default function AppPage() {
  // ── 4-State Auth Model (INITIALIZING → UNAUTHENTICATED | AUTHENTICATED | GUEST) ──
  const [authStatus, setAuthStatus] = useState<AuthStatus>("INITIALIZING");
  const [authEmail, setAuthEmail] = useState<string | undefined>(undefined);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [showIntroSplash, setShowIntroSplash] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setShowIntroSplash(false), 900);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;
    let cleanupPush: (() => void) | undefined;
    async function checkSession() {
      const sb = getSupabaseClient();
      if (sb) {
        try {
          const { data } = await sb.auth.getSession();
          if (!active) return;
          if (data.session) {
            setAuthEmail(data.session.user.email ?? undefined);
            setAuthStatus("AUTHENTICATED");
            cleanupPush?.();
            cleanupPush = registerNativePushListener(data.session.user.id);
            return;
          }
        } catch {
          // Fall through to local guest check
        }
      }
      if (!active) return;
      try {
        // Clear legacy localStorage guest flag so cold app launch always starts at Login
        localStorage.removeItem("vb-auth-guest");
        // Guest mode is entered ONLY when explicitly started by the user in this session
        if (sessionStorage.getItem("vb-auth-guest") === "true") {
          setAuthStatus("GUEST");
          return;
        }
      } catch {
        // Ignore
      }
      setAuthStatus("UNAUTHENTICATED");
    }
    void checkSession();

    const sb = getSupabaseClient();
    const sub = sb?.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session) {
        setAuthEmail(session.user.email ?? undefined);
        setAuthStatus("AUTHENTICATED");
        cleanupPush?.();
        cleanupPush = registerNativePushListener(session.user.id);
      }
    });

    // Handle deep-link callback returning from Chrome after Google Sign-In on Android APK
    const win = window as unknown as {
      __vbOnOAuthCallback?: (url: string) => void;
      VocaBridgeApp?: { consumePendingOAuthUrl?: () => string };
    };
    const handleOAuthCallbackUrl = async (rawUrl: string) => {
      if (!rawUrl || !sb) return;
      try {
        const parsed = new URL(rawUrl);
        const code = parsed.searchParams.get("code");
        if (code) {
          const { data } = await sb.auth.exchangeCodeForSession(code);
          if (data.session && active) {
            setAuthEmail(data.session.user.email ?? undefined);
            setAuthStatus("AUTHENTICATED");
            cleanupPush?.();
            cleanupPush = registerNativePushListener(data.session.user.id);
          }
          return;
        }
        const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
        const accessToken = hashParams.get("access_token");
        const refreshToken = hashParams.get("refresh_token");
        if (accessToken && refreshToken) {
          const { data } = await sb.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (data.session && active) {
            setAuthEmail(data.session.user.email ?? undefined);
            setAuthStatus("AUTHENTICATED");
            cleanupPush?.();
            cleanupPush = registerNativePushListener(data.session.user.id);
          }
        }
      } catch {
        // Ignore malformed callback URLs
      }
    };
    win.__vbOnOAuthCallback = (url: string) => {
      void handleOAuthCallbackUrl(url);
    };
    const pendingOAuth = win.VocaBridgeApp?.consumePendingOAuthUrl?.();
    if (pendingOAuth) {
      void handleOAuthCallbackUrl(pendingOAuth);
    }

    return () => {
      active = false;
      cleanupPush?.();
      win.__vbOnOAuthCallback = undefined;
      sub?.data.subscription.unsubscribe();
    };
  }, []);

  // ── Settings loaded once from localStorage (vb-settings) ─────────────────
  const [initialSettings] = useState(() => readStoredSettings());
  const [lang, setLang] = useState<string>(() => initialSettings?.lang ?? "en");
  const [captionLang, setCaptionLang] = useState<string>(
    () => initialSettings?.captionLang ?? initialSettings?.lang ?? "en"
  );
  const [speechLang, setSpeechLang] = useState<string>(
    () => initialSettings?.speechLang ?? initialSettings?.lang ?? "en"
  );
  const [captionDisplayLang, setCaptionDisplayLang] = useState<CaptionDisplayLang>("original");
  const captionDisplayLangRef = useRef<CaptionDisplayLang>("original");
  useEffect(() => {
    captionDisplayLangRef.current = captionDisplayLang;
  }, [captionDisplayLang]);
  const handleQuickLangChange = useCallback((nextLang: string) => {
    setLang(nextLang);
    setCaptionLang(nextLang);
    setSpeechLang(nextLang);
    try {
      const existing = readStoredSettings() || {};
      localStorage.setItem(
        "vb-settings",
        JSON.stringify({
          ...existing,
          lang: nextLang,
          appLang: nextLang,
          captionLang: nextLang,
          speechLang: nextLang,
        })
      );
    } catch {
      // Ignore
    }
  }, []);
  const voiceId = initialSettings?.voiceId ?? "Rachel";
  const rate = typeof initialSettings?.rate === "number" ? initialSettings.rate : 1;
  const pitch = typeof initialSettings?.pitch === "number" ? initialSettings.pitch : 1;
  const quickPhrases: string[] =
    Array.isArray(initialSettings?.quickPhrases) && initialSettings.quickPhrases.length > 0
      ? initialSettings.quickPhrases
      : DEFAULT_QUICK_PHRASES;
  const largeText = Boolean(initialSettings?.largeText);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [spokenHistory, setSpokenHistory] = useState<SpokenEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem("vb-chat-messages");
      const parsed = raw ? (JSON.parse(raw) as ChatMessage[]) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const e2eePrivateKeyRef = useRef<CryptoKey | null>(null);
  const e2eeSharedKeyRef = useRef<CryptoKey | null>(null);
  const [isChatEncrypted, setIsChatEncrypted] = useState(false);
  const [activeContactLabel, setActiveContactLabel] = useState<string | null>(null);
  useEffect(() => {
    try {
      localStorage.setItem("vb-chat-messages", JSON.stringify(chatMessages.slice(-200)));
      if (activeContactLabel) {
        const rawThreads = localStorage.getItem("vb-chat-threads-v1");
        const threads = rawThreads ? (JSON.parse(rawThreads) as Record<string, ChatMessage[]>) : {};
        threads[activeContactLabel] = chatMessages.filter(
          (m) => (m.senderName || activeContactLabel) === activeContactLabel || m.direction === "sent"
        ).slice(-100);
        localStorage.setItem("vb-chat-threads-v1", JSON.stringify(threads));
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [chatMessages, activeContactLabel]);
  const [copiedTranscript, setCopiedTranscript] = useState(false);
  const [lastDelivery, setLastDelivery] = useState<"webrtc" | "relay" | "local" | null>(null);
  const [lastPlaybackStatus, setLastPlaybackStatus] = useState<"sent" | "speaking" | "completed" | "stopped" | "error" | null>(null);
  const [lastEmergencyDelivery, setLastEmergencyDelivery] = useState<"webrtc" | "relay" | "local" | null>(null);

  // ── LLM expand + IntentLock state ────────────────────────────────────────
  const [expandedText, setExpandedText] = useState<string | null>(null);
  const [intentAnalysis, setIntentAnalysis] = useState<IntentLockAnalysis | null>(null);
  const [isExpanding, setIsExpanding] = useState(false);
  const [selectedRole, setSelectedRole] = useState<CallRole | null>(getInitialRole);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(readStoredProfile);

  // Always keep Supabase `profiles` in sync for authenticated users (even if profile was
  // originally created before cloud sync was enabled) so phone-number FCM push lookup works.
  useEffect(() => {
    if (authStatus !== "AUTHENTICATED" || !userProfile) return;
    const sb = getSupabaseClient();
    if (!sb) return;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await sb.auth.getSession();
        const userId = data.session?.user?.id;
        if (!userId || cancelled) return;
        const digits = (userProfile.phone || "").replace(/\D/g, "");
        const cleanPhone = digits.length > 10 ? digits.slice(-10) : digits;
        await sb.from("profiles").upsert(
          {
            id: userId,
            display_name: userProfile.name || "VocaBridge User",
            phone_number: cleanPhone || null,
            phone_discoverable: cleanPhone.length === 10,
            app_lang: userProfile.lang === "te" || userProfile.lang === "hi" ? userProfile.lang : "en",
            caption_lang: userProfile.lang === "te" || userProfile.lang === "hi" ? userProfile.lang : "en",
            speech_lang: userProfile.lang === "te" || userProfile.lang === "hi" ? userProfile.lang : "en",
            comm_preference: userProfile.commPreference || "text-first",
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );
      } catch {
        // Ignore transient offline errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [authStatus, userProfile]);
  const [screenStack, setScreenStack] = useState<ScreenId[]>(["home"]);
  const currentScreen = screenStack[screenStack.length - 1] ?? "home";
  const currentScreenRef = useRef<ScreenId>(currentScreen);
  useEffect(() => {
    currentScreenRef.current = currentScreen;
  }, [currentScreen]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [msgToast, setMsgToast] = useState<{ id: string; senderName: string; text: string } | null>(null);
  const msgToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const playNotificationChime = useCallback(() => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
      osc.onended = () => void ctx.close().catch(() => {});
    } catch {
      // Ignore autoplay-blocked chime
    }
  }, []);

  useEffect(() => {
    if (currentScreen === "messages") {
      Promise.resolve().then(() => {
        setUnreadCount(0);
        setMsgToast(null);
      });
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
        void Notification.requestPermission().catch(() => {});
      }
    }
  }, [currentScreen]);

  const navigateTo = useCallback((next: ScreenId) => {
    setScreenStack((prev) => {
      if (prev[prev.length - 1] === next) return prev;
      return [...prev, next];
    });
  }, []);

  const switchPrimaryTab = useCallback((tab: "home" | "contacts" | "calls" | "history") => {
    setScreenStack(tab === "home" ? ["home"] : ["home", tab]);
  }, []);

  const goBackScreen = useCallback(() => {
    setScreenStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev));
  }, []);
  const [showWalkthrough, setShowWalkthrough] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem("vb-walkthrough-done") !== "true";
    } catch {
      return false;
    }
  });
  const [showEndCallConfirm, setShowEndCallConfirm] = useState(false);
  const [receivedSpeech, setReceivedSpeech] = useState<Array<{ id: string; text: string; time: string; source?: "sign" | "text" | "picture" }>>([]);
  const callRole: CallRole = selectedRole ?? "nonspeaking";
  const t = getUIStrings(lang);

  // ── Suggested replies ────────────────────────────────────────────────────
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [suggestDemoMode, setSuggestDemoMode] = useState(false);

  // ── Compose text ─────────────────────────────────────────────────────────
  const [composeText, setComposeText] = useState("");

  const bcp47 = LANGUAGES.find((l) => l.code === lang)?.bcp47 ?? "en-IN";
  const captionBcp47 = LANGUAGES.find((l) => l.code === captionLang)?.bcp47 ?? bcp47;
  const speechBcp47 = LANGUAGES.find((l) => l.code === speechLang)?.bcp47 ?? bcp47;

  // ── STT ─────────────────────────────────────────────────────────────────
  const {
    utterances,
    interim,
    isListening,
    sttState,
    sttError,
    supported: sttSupported,
    startListening,
    stopListening,
    pushExternalUtterance,
    clearUtterances,
  } = useSpeechRecognition(captionBcp47);

  // ── WebRTC Live Relay ────────────────────────────────────────────────────
  const routeAudioRef = useRef<(audio: HTMLAudioElement) => void>(() => {});
  const sendRelayRef = useRef<(msg: RelayMessage) => void>(() => {});

  const { speak, stop: stopSpeaking, isSpeaking, ttsError } = useTTS(
    voiceId,
    rate,
    pitch,
    useCallback((audio: HTMLAudioElement) => {
      routeAudioRef.current(audio);
    }, [])
  );

  const handleRelayMessage = useCallback(
    (msg: RelayMessage) => {
      if (msg.type === "caption") {
        const target = captionDisplayLangRef.current;
        if (!msg.isFinal || target === "original" || msg.lang === target) {
          pushExternalUtterance(msg.text, msg.isFinal);
        } else {
          void translateCaptionText(msg.text, target, msg.lang).then(({ text, original }) => {
            const formatted = original ? `${text}\n[orig:${original}]` : text;
            pushExternalUtterance(formatted, true);
          });
        }
      } else if (msg.type === "relay-utterance") {
        setReceivedSpeech((prev) => [
          {
            id: msg.id || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            text: msg.text,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            source: msg.source,
          },
          ...prev.slice(0, 29),
        ]);
        const prefix = msg.source === "sign" ? "[Sign to Text]" : "[Remote Voice]";
        pushExternalUtterance(`${prefix} ${msg.text}`, true);
        sendRelayRef.current({ type: "utterance-status", id: msg.id, status: "speaking" });
        void speak(msg.text, msg.lang, { interrupt: false, utteranceId: msg.id }).then(() => {
          sendRelayRef.current({ type: "utterance-status", id: msg.id, status: "completed" });
        });
      } else if (msg.type === "utterance-status") {
        setLastPlaybackStatus(msg.status);
      } else if (msg.type === "relay-stop") {
        stopSpeaking();
      } else if (msg.type === "e2ee-key") {
        if (e2eePrivateKeyRef.current && msg.pubKeyJwk) {
          void deriveSharedAesKey(e2eePrivateKeyRef.current, msg.pubKeyJwk).then((shared) => {
            if (shared) {
              e2eeSharedKeyRef.current = shared;
              setIsChatEncrypted(true);
            }
          });
        }
      } else if (msg.type === "chat-message") {
        const processIncomingChat = async () => {
          let plainText = msg.text;
          if (msg.encrypted && msg.iv && e2eeSharedKeyRef.current) {
            const decrypted = await decryptText(e2eeSharedKeyRef.current, msg.text, msg.iv);
            plainText = decrypted ?? "[Encrypted message — unable to decrypt]";
          }
          const sender = msg.senderName || "Partner";
          setActiveContactLabel(sender);
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === msg.id)) return prev;
            return [
              ...prev.slice(-199),
              {
                id: msg.id,
                text: plainText,
                direction: "received",
                senderName: sender,
                timestamp: msg.timestamp || Date.now(),
              },
            ];
          });
          playNotificationChime();
          if (currentScreenRef.current !== "messages") {
            setUnreadCount((c) => c + 1);
            setMsgToast({ id: msg.id, senderName: sender, text: plainText });
            if (msgToastTimerRef.current) clearTimeout(msgToastTimerRef.current);
            msgToastTimerRef.current = setTimeout(() => setMsgToast(null), 5000);
          }
          if (
            typeof window !== "undefined" &&
            document.hidden &&
            "Notification" in window &&
            Notification.permission === "granted"
          ) {
            try {
              new Notification(`Message from ${sender}`, {
                body: plainText,
                icon: "/icons/logo.png",
              });
            } catch {
              // Ignore
            }
          }
        };
        void processIncomingChat();
      }
    },
    [pushExternalUtterance, speak, stopSpeaking]
  );

  const handleRemoteAudio = useCallback(() => {
    // Caption listening is started cleanly once by the peerState === "connected" effect
  }, []);

  const {
    myPeerId,
    sessionCode,
    sessionToken,
    peerState,
    incomingCallFrom,
    acceptIncomingCall,
    rejectIncomingCall,
    localVideoStream,
    remoteVideoStream,
    isVideoOn,
    videoError,
    startVideo,
    stopVideo,
    micMuted,
    micPermission,
    audioBlocked,
    unlockAudio,
    setMicMuted,
    startCall,
    callByCode,
    callByPhoneNumber,
    endCall,
    routeAudioToCall,
    sendRelayMessage,
    error: peerError,
  } = usePeer({
    enabled: (authStatus === "AUTHENTICATED" || authStatus === "GUEST") && Boolean(selectedRole),
    role: callRole,
    userPhone: userProfile?.phone,
    userName: userProfile?.name,
    onRemoteAudio: handleRemoteAudio,
    onRelayMessage: handleRelayMessage,
  });

  // Auto-join from QR invite URL (?role=speaking&peer=...&token=...)
  const autoJoinedRef = useRef(false);
  useEffect(() => {
    if (autoJoinedRef.current || !myPeerId || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const urlPeer = params.get("peer");
    const urlToken = params.get("token") ?? undefined;
    if (urlPeer) {
      autoJoinedRef.current = true;
      startCall(urlPeer, urlToken);
    }
  }, [myPeerId, startCall]);

  useEffect(() => {
    routeAudioRef.current = routeAudioToCall;
    sendRelayRef.current = sendRelayMessage;
  }, [routeAudioToCall, sendRelayMessage]);

  // Auto-start continuous captions once when Speaking Partner connects,
  // play a gentle connected chime + vibrate once,
  // and ALWAYS stop listening immediately when call disconnects.
  const autoStartedCallSttRef = useRef(false);
  const prevPeerStateRef = useRef(peerState);
  useEffect(() => {
    if (prevPeerStateRef.current !== "connected" && peerState === "connected") {
      try {
        navigator.vibrate?.(90);
      } catch {
        // Ignore
      }
      playNotificationChime();
      // Initiate ECDH P-256 key exchange for end-to-end encrypted direct messages
      void generateE2EEKeyPair().then((kp) => {
        if (!kp) return;
        e2eePrivateKeyRef.current = kp.keyPair.privateKey;
        sendRelayRef.current({ type: "e2ee-key", pubKeyJwk: kp.publicJwk });
      });
    }
    if (prevPeerStateRef.current === "connected" && peerState !== "connected") {
      e2eePrivateKeyRef.current = null;
      e2eeSharedKeyRef.current = null;
      Promise.resolve().then(() => setIsChatEncrypted(false));
    }
    prevPeerStateRef.current = peerState;
    if (peerState !== "connected") {
      if (autoStartedCallSttRef.current || isListening) {
        stopListening();
      }
      autoStartedCallSttRef.current = false;
      return;
    }
    if (callRole === "speaking" && sttSupported && !isListening && !autoStartedCallSttRef.current) {
      autoStartedCallSttRef.current = true;
      startListening();
    }
  }, [peerState, callRole, isListening, sttSupported, startListening, stopListening, playNotificationChime]);

  const handleEndCall = useCallback(() => {
    autoStartedCallSttRef.current = false;
    stopVideo();
    stopListening();
    stopSpeaking();
    endCall();
  }, [stopVideo, stopListening, stopSpeaking, endCall]);

  // Forward speaking caller's live STT captions over PeerJS DataConnection
  const lastForwardedId = useRef<string | null>(null);
  useEffect(() => {
    if (peerState !== "connected" || callRole !== "speaking") return;
    if (!utterances.length) return;
    const last = utterances[utterances.length - 1];
    if (last.id === lastForwardedId.current) return;
    if (last.text.startsWith("[Remote Voice]")) return;
    lastForwardedId.current = last.id;
    sendRelayMessage({ type: "caption", id: last.id, text: last.text, isFinal: true, lang: captionLang });
  }, [utterances, peerState, callRole, captionLang, sendRelayMessage]);

  useEffect(() => {
    if (peerState !== "connected" || callRole !== "speaking" || !interim) return;
    sendRelayMessage({ type: "caption", text: interim, isFinal: false, lang: captionLang });
  }, [interim, peerState, callRole, captionLang, sendRelayMessage]);

  // ── Fetch suggested replies when a new complete callee utterance arrives ─
  const lastUtteranceId = useRef<string | null>(null);
  useEffect(() => {
    if (!utterances.length) return;
    const last = utterances[utterances.length - 1];
    if (last.id === lastUtteranceId.current) return;
    lastUtteranceId.current = last.id;

    // Skip echoed remote voice lines
    if (last.text.startsWith("[Remote Voice]")) return;

    const transcriptContext = utterances
      .filter((u) => !u.text.startsWith("[Remote Voice]"))
      .slice(-5)
      .map((u) => u.text)
      .join("\n");

    const isStaticOrNative =
      process.env.NEXT_PUBLIC_STATIC_EXPORT === "true" ||
      (typeof window !== "undefined" && Boolean(window.VocaBridgeTTS?.isAvailable()));

    if (isStaticOrNative) {
      Promise.resolve().then(() => {
        setSuggestions(generateContextualSuggestions(transcriptContext, lang));
        setSuggestDemoMode(true);
      });
      return;
    }

    fetch("/api/suggest", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: transcriptContext, lang }),
    })
      .then((r) => {
        if (!r.ok) throw new Error("API unavailable");
        return r.json();
      })
      .then((data: { suggestions: string[]; demoMode: boolean }) => {
        setSuggestions(data.suggestions ?? []);
        setSuggestDemoMode(data.demoMode);
      })
      .catch(() => {
        setSuggestions(generateContextualSuggestions(transcriptContext, lang));
        setSuggestDemoMode(true);
      });
  }, [utterances, lang]);

  // ── LLM expand ───────────────────────────────────────────────────────────
  const [tone, setTone] = useState<"neutral" | "polite" | "urgent" | "friendly">("polite");

  const handleExpand = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      setIsExpanding(true);
      setExpandedText(null);
      try {
        const isStaticOrNative =
          process.env.NEXT_PUBLIC_STATIC_EXPORT === "true" ||
          (typeof window !== "undefined" && Boolean(window.VocaBridgeTTS?.isAvailable()));
        if (isStaticOrNative) {
          throw new Error("Offline/Static APK mode");
        }
        const context = utterances
          .slice(-3)
          .map((u) => `Callee: ${u.text}`)
          .join("\n");
        const res = await fetch("/api/expand", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, tone, lang, context }),
        });
        if (!res.ok) throw new Error("API unavailable");
        const data = (await res.json()) as IntentLockAnalysis & { demoMode: boolean; llmMs?: number };
        setExpandedText(data.expanded);
        setIntentAnalysis({
          expanded: data.expanded,
          intentPreserved: data.intentPreserved ?? true,
          ambiguous: data.ambiguous ?? false,
          clarificationQuestion: data.clarificationQuestion,
          negationPreserved: data.negationPreserved ?? true,
          segments: data.segments ?? [],
          inferredDetails: data.inferredDetails ?? [],
          unsupportedAdditions: data.unsupportedAdditions ?? [],
        });
      } catch {
        const amb = detectAmbiguity(text);
        if (amb.ambiguous) {
          setExpandedText(text);
          setIntentAnalysis({
            expanded: text,
            intentPreserved: false,
            ambiguous: true,
            clarificationQuestion: amb.clarificationQuestion,
            negationPreserved: true,
            segments: [],
            inferredDetails: [],
            unsupportedAdditions: [],
          });
        } else {
          const expanded = expandShorthandLocally(text, tone, lang);
          setExpandedText(expanded);
          setIntentAnalysis(analyzeIntentLock(text, expanded));
        }
      } finally {
        setIsExpanding(false);
      }
    },
    [tone, lang, utterances]
  );

  // ── Speak confirmed message ───────────────────────────────────────────────
  const handleSpeak = useCallback(
    async (text: string, source: "sign" | "text" | "picture" = "text") => {
      const clean = text.trim();
      if (!clean) return;
      const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setSpokenHistory((prev) => [
        {
          id: msgId,
          text: clean,
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        },
        ...prev.slice(0, 19),
      ]);
      if (peerState === "connected") {
        // Send confirmed message over DataChannel so Phone B speaks it via its native Android TTS
        sendRelayMessage({
          type: "relay-utterance",
          id: msgId,
          text: clean,
          lang: speechBcp47,
          rate,
          pitch,
          source,
        });
        setLastDelivery("relay");
        setLastPlaybackStatus("sent");
      } else {
        await speak(clean, speechBcp47, { interrupt: true, utteranceId: msgId });
        setLastDelivery("local");
        setLastPlaybackStatus("completed");
      }
      setExpandedText(null);
      setIntentAnalysis(null);
      setComposeText("");
    },
    [speak, speechBcp47, peerState, sendRelayMessage, rate, pitch]
  );

  const handleStopAll = useCallback(() => {
    stopSpeaking();
    if (peerState === "connected") {
      sendRelayMessage({ type: "relay-stop" });
    }
  }, [stopSpeaking, peerState, sendRelayMessage]);

  const copyTranscript = useCallback(() => {
    const lines = [
      ...utterances.map((u) => `Other: ${u.text}`),
      ...[...spokenHistory].reverse().map((s) => `You (${s.time}): ${s.text}`),
    ];
    if (!lines.length) return;
    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      setCopiedTranscript(true);
      setTimeout(() => setCopiedTranscript(false), 2000);
    });
  }, [utterances, spokenHistory]);

  // ── Emergency (offline-ready + call relay) ───────────────────────────────
  const handleEmergency = useCallback(
    async (phrase: string) => {
      const clean = phrase.trim() || EMERGENCY_TEXT;
      const msgId = `emerg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      if (peerState === "connected") {
        sendRelayMessage({ type: "relay-utterance", id: msgId, text: clean, lang: speechBcp47, rate, pitch });
        setLastEmergencyDelivery("relay");
      } else {
        await speak(clean, speechBcp47, { interrupt: true, utteranceId: msgId });
        setLastEmergencyDelivery("local");
      }
    },
    [speak, speechBcp47, peerState, sendRelayMessage, rate, pitch]
  );

  // ── Quick phrase → compose ────────────────────────────────────────────────
  const handleQuickPhrase = useCallback((phrase: string) => {
    setComposeText(phrase);
    setExpandedText(phrase);
  }, []);

  // ── Suggestion → compose ─────────────────────────────────────────────────
  const handleSuggestion = useCallback((s: string) => {
    setComposeText(s);
    setExpandedText(s);
  }, []);

  const handleSendChatMessage = useCallback(
    (text: string) => {
      if (peerState !== "connected") return;
      const msg: ChatMessage = {
        id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text,
        direction: "sent",
        senderName: userProfile?.name || undefined,
        timestamp: Date.now(),
      };
      setChatMessages((prev) => [...prev.slice(-199), msg]);
      const sendEncryptedOrPlain = async () => {
        if (e2eeSharedKeyRef.current) {
          try {
            const { ciphertext, iv } = await encryptText(e2eeSharedKeyRef.current, text);
            sendRelayRef.current({
              type: "chat-message",
              id: msg.id,
              text: ciphertext,
              iv,
              encrypted: true,
              senderName: msg.senderName,
              timestamp: msg.timestamp,
            });
            return;
          } catch {
            // Fall through to plain WebRTC DataChannel
          }
        }
        sendRelayRef.current({
          type: "chat-message",
          id: msg.id,
          text: msg.text,
          senderName: msg.senderName,
          timestamp: msg.timestamp,
        });
      };
      void sendEncryptedOrPlain();
    },
    [peerState, userProfile?.name]
  );

  const handleClearChatMessages = useCallback(() => {
    setChatMessages([]);
    try {
      localStorage.removeItem("vb-chat-messages");
    } catch {
      // Ignore
    }
  }, []);

  const handleAcceptIncoming = useCallback(
    async (chosenRole: CallRole) => {
      setSelectedRole(chosenRole);
      await acceptIncomingCall(chosenRole);
      navigateTo("active-call");
    },
    [acceptIncomingCall, navigateTo]
  );

  const handleCompleteSetup = useCallback((profile: UserProfile) => {
    setUserProfile(profile);
    setLang(profile.lang);
    setSelectedRole(profile.role);
    try {
      localStorage.setItem("vb-profile", JSON.stringify(profile));
      const existing = readStoredSettings() || {};
      localStorage.setItem(
        "vb-settings",
        JSON.stringify({
          ...existing,
          lang: profile.lang,
          captionLang: existing.captionLang || profile.lang,
          speechLang: existing.speechLang || profile.lang,
        })
      );
    } catch {
      // Ignore
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    if (peerState !== "idle") handleEndCall();
    const sb = getSupabaseClient();
    if (sb) {
      await sb.auth.signOut().catch(() => {});
    }
    try {
      sessionStorage.removeItem("vb-auth-guest");
      localStorage.removeItem("vb-auth-guest");
      localStorage.removeItem("vb-auth-local");
    } catch {
      // Ignore
    }
    setAuthStatus("UNAUTHENTICATED");
    setAuthEmail(undefined);
  }, [peerState, handleEndCall]);

  const handleCloseWalkthrough = useCallback(() => {
    setShowWalkthrough(false);
    try {
      localStorage.setItem("vb-walkthrough-done", "true");
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    if ((authStatus !== "AUTHENTICATED" && authStatus !== "GUEST") || typeof window === "undefined") return;
    const win = window as unknown as { __vbOnAndroidBack?: () => string };
    win.__vbOnAndroidBack = () => {
      if (showWalkthrough) {
        handleCloseWalkthrough();
        return "handled";
      }
      if (showEndCallConfirm) {
        setShowEndCallConfirm(false);
        return "handled";
      }
      if (showExitConfirm) {
        setShowExitConfirm(false);
        return "handled";
      }
      if (!selectedRole) {
        void handleSignOut();
        return "handled";
      }
      if (currentScreen === "active-call" && (peerState === "connected" || peerState === "connecting")) {
        setShowEndCallConfirm(true);
        return "handled";
      }
      if (screenStack.length > 1) {
        goBackScreen();
        return "handled";
      }
      if (peerState === "connected" || peerState === "connecting") {
        setShowEndCallConfirm(true);
        return "handled";
      }
      setShowExitConfirm(true);
      return "handled";
    };
    return () => {
      win.__vbOnAndroidBack = undefined;
    };
  }, [authStatus, selectedRole, showWalkthrough, showEndCallConfirm, showExitConfirm, currentScreen, screenStack.length, peerState, handleCloseWalkthrough, goBackScreen, handleSignOut]);

  if (showIntroSplash || authStatus === "INITIALIZING") {
    return (
      <div className="flex flex-col h-dvh items-center justify-center bg-white dark:bg-[#0D0F12] px-6 text-center">
        <div className="relative mb-5 flex items-center justify-center">
          <span
            className="absolute h-24 w-24 rounded-3xl bg-teal-500/15 animate-ping motion-reduce:animate-none"
            aria-hidden="true"
          />
          <Image
            src="/icons/logo.png"
            alt="VocaBridge"
            width={64}
            height={64}
            className="relative rounded-2xl shadow-sm"
            priority
          />
        </div>
        <div className="flex items-center gap-1 mb-3 h-4" aria-hidden="true">
          <span className="w-1 h-2.5 rounded-full bg-teal-600/70 animate-pulse motion-reduce:animate-none" />
          <span className="w-1 h-4 rounded-full bg-teal-600 animate-pulse motion-reduce:animate-none" />
          <span className="w-1 h-3 rounded-full bg-teal-600/80 animate-pulse motion-reduce:animate-none" />
          <span className="w-1 h-2 rounded-full bg-teal-600/60 animate-pulse motion-reduce:animate-none" />
        </div>
        <p className="text-xl font-bold tracking-tight text-[#0B1D30] dark:text-white">VocaBridge</p>
        <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
          Communication without barriers.
        </p>
      </div>
    );
  }

  if (authStatus === "UNAUTHENTICATED") {
    return (
      <AuthWelcome
        onAuthenticated={(email, isGuest) => {
          setAuthEmail(email);
          setAuthStatus(isGuest ? "GUEST" : "AUTHENTICATED");
        }}
      />
    );
  }

  if (!selectedRole) {
    return (
      <div className="flex flex-col h-dvh overflow-y-auto bg-white dark:bg-[#0b0b0c]">
        {incomingCallFrom && (
          <IncomingCallModal
            caller={incomingCallFrom}
            onAccept={(r) => void handleAcceptIncoming(r)}
            onDecline={rejectIncomingCall}
          />
        )}
        <div className="flex items-center justify-between px-3 py-2 border-b border-neutral-100 dark:border-neutral-800">
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="min-h-[44px] px-2.5 inline-flex items-center gap-1.5 rounded-xl text-sm font-semibold text-[#0b0b0c] dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800 focus-ring"
            aria-label={t.back}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>{t.back}</span>
          </button>
          <div className="flex items-center gap-2 font-semibold text-sm text-[#0b0b0c] dark:text-white">
            <Image src="/icons/logo.png" alt="" width={24} height={24} className="rounded-lg" />
            <span>VocaBridge</span>
          </div>
          <Link href="/app/settings" className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center btn-ghost rounded-full" aria-label="Settings">
            <Settings2 className="h-4 w-4" />
          </Link>
        </div>
        <AccountSetup
          initialProfile={userProfile ? { ...userProfile, email: userProfile.email || authEmail } : authEmail ? { name: "", email: authEmail, phone: "", role: "nonspeaking", commPreference: "text-first", lang } : null}
          lang={lang}
          onLangChange={setLang}
          onComplete={handleCompleteSetup}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-dvh overflow-hidden bg-white dark:bg-[#0b0b0c]">
      {msgToast && (
        <div
          className="fixed top-3 inset-x-3 z-50 mx-auto max-w-md rounded-2xl bg-[#0B1D30] dark:bg-teal-900 text-white shadow-xl border border-white/10 p-3 flex items-center justify-between gap-3"
          role="status"
          aria-live="polite"
        >
          <button
            type="button"
            onClick={() => {
              setMsgToast(null);
              setUnreadCount(0);
              navigateTo("messages");
            }}
            className="flex-1 text-left min-w-0"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-teal-300">
              New message · {msgToast.senderName}
            </p>
            <p className="text-sm font-medium truncate">{msgToast.text}</p>
          </button>
          <button
            type="button"
            onClick={() => setMsgToast(null)}
            className="px-2 py-1 rounded-lg text-xs text-white/70 hover:text-white shrink-0"
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      )}
      {incomingCallFrom && (
        <IncomingCallModal
          caller={incomingCallFrom}
          onAccept={(r) => void handleAcceptIncoming(r)}
          onDecline={rejectIncomingCall}
        />
      )}
      {showWalkthrough && (
        <WalkthroughModal
          lang={lang}
          isCallActive={peerState === "connected"}
          onListen={(text) => {
            if (peerState !== "connected") {
              void speak(text, speechBcp47, { interrupt: true });
            }
          }}
          onClose={handleCloseWalkthrough}
        />
      )}
      {showEndCallConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="end-call-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#111215] border border-neutral-200 dark:border-neutral-800 p-6 shadow-2xl space-y-4">
            <h2 id="end-call-title" className="text-lg font-bold text-[#0b0b0c] dark:text-white">
              {t.endCallConfirmTitle}
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              {t.endCallConfirmBody}
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowEndCallConfirm(false)}
                className="w-full min-h-[48px] btn-primary justify-center text-sm font-semibold"
              >
                {t.stayInCall}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowEndCallConfirm(false);
                  switchPrimaryTab("home");
                }}
                className="w-full min-h-[48px] btn-secondary justify-center text-sm font-semibold"
              >
                Return to Home (Keep Call Active)
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowEndCallConfirm(false);
                  handleEndCall();
                  switchPrimaryTab("home");
                }}
                className="w-full min-h-[48px] btn-danger justify-center text-sm font-semibold"
              >
                {t.leaveCall}
              </button>
            </div>
          </div>
        </div>
      )}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="home-exit-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#111215] border border-neutral-200 dark:border-neutral-800 p-6 shadow-2xl space-y-4">
            <h2 id="home-exit-title" className="text-lg font-bold text-[#0b0b0c] dark:text-white">
              Exit VocaBridge?
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              Your typed message and local profile are saved on this phone.
            </p>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 min-h-[48px] btn-secondary justify-center text-sm font-semibold"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitConfirm(false);
                  const win = window as unknown as { VocaBridgeApp?: { exitApp: () => void } };
                  win.VocaBridgeApp?.exitApp();
                }}
                className="flex-1 min-h-[48px] btn-danger justify-center text-sm font-semibold"
              >
                Exit App
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Single Native Top App Bar (only on Primary Tabs; secondary screens use ScreenLayout's single bar) */}
      {PRIMARY_TABS.has(currentScreen) && (
        <header className="sticky top-0 z-20 android-bar px-4 shrink-0">
          <div className="max-w-xl mx-auto h-14 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Image src="/icons/logo.png" alt="" width={26} height={26} className="rounded-lg shrink-0" />
              <span className="text-[17px] font-semibold tracking-tight text-[#111315] dark:text-white truncate">
                {currentScreen === "home"
                  ? "VocaBridge"
                  : currentScreen === "contacts"
                  ? t.contacts
                  : currentScreen === "calls"
                  ? t.calls
                  : t.history}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isSpeaking && (
                <button
                  type="button"
                  onClick={handleStopAll}
                  className="min-h-[36px] px-3 rounded-full bg-red-600 text-white text-xs font-semibold"
                >
                  {t.stop}
                </button>
              )}

              {/* Always-visible Language Selector */}
              <div className="inline-flex items-center gap-1 rounded-lg border border-[#E5E7EB] dark:border-neutral-700 bg-white dark:bg-[#14171C] px-2 min-h-[36px]">
                <Globe className="h-3.5 w-3.5 text-neutral-500 shrink-0" aria-hidden="true" />
                <select
                  value={lang}
                  onChange={(e) => handleQuickLangChange(e.target.value)}
                  aria-label="Select language"
                  className="bg-transparent text-xs font-semibold text-[#0B1D30] dark:text-white focus:outline-none py-1 pr-1"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code} className="bg-white text-[#0B1D30] dark:bg-[#14171C] dark:text-white">
                      {l.label}
                    </option>
                  ))}
                </select>
              </div>

              {userProfile?.commPreference === "combined" && (
                <div className="inline-flex rounded-lg border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-800 p-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRole("nonspeaking")}
                    className={`min-h-[32px] px-2.5 rounded-md text-xs font-semibold transition-colors ${
                      selectedRole === "nonspeaking"
                        ? "bg-white dark:bg-[#16181C] text-[#111315] dark:text-white shadow-sm"
                        : "text-neutral-500 dark:text-neutral-400"
                    }`}
                  >
                    {t.textModeLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedRole("speaking")}
                    className={`min-h-[32px] px-2.5 rounded-md text-xs font-semibold transition-colors ${
                      selectedRole === "speaking"
                        ? "bg-white dark:bg-[#16181C] text-[#111315] dark:text-white shadow-sm"
                        : "text-neutral-500 dark:text-neutral-400"
                    }`}
                  >
                    {t.speechModeLabel}
                  </button>
                </div>
              )}

              {(peerState === "connected" || peerState === "connecting") && (
                <button
                  type="button"
                  onClick={() => navigateTo("active-call")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-2.5 py-1 text-xs font-semibold"
                >
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                  <span>{peerState === "connected" ? t.connected : t.connecting}</span>
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {currentScreen === "contacts" ? (
        <div className="flex-1 overflow-y-auto scrollbar-thin android-canvas">
          <div className="max-w-xl mx-auto px-4 py-4 space-y-4">
            <PairingPanel
              role={callRole}
              myPeerId={myPeerId}
              sessionCode={sessionCode}
              sessionToken={sessionToken}
              onJoinSession={(code, tok) => {
                startCall(code, tok);
                navigateTo("active-call");
              }}
              onCallByCode={(code) => {
                callByCode(code);
                navigateTo("active-call");
              }}
              onCallByPhone={(phone) => {
                callByPhoneNumber(phone);
                void sendIncomingCallPush({
                  targetPhone: phone,
                  callerName: userProfile?.name || "VocaBridge Caller",
                  sessionCode: sessionCode ?? "",
                  callerPeerId: myPeerId ?? "",
                });
                navigateTo("active-call");
              }}
              isConnecting={peerState === "connecting"}
            />
          </div>
        </div>
      ) : currentScreen === "calls" ? (
        <div className="flex-1 overflow-y-auto scrollbar-thin android-canvas">
          <div className="max-w-xl mx-auto px-4 py-4 space-y-4">
            {peerState === "connected" || peerState === "connecting" ? (
              <div className="android-group p-5 space-y-3">
                <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                  {peerState === "connected" ? "Call is active" : "Connecting to partner…"}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => navigateTo("active-call")}
                    className="flex-1 android-btn-primary"
                  >
                    Open Call Screen
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowEndCallConfirm(true)}
                    className="min-h-[48px] px-4 rounded-xl bg-red-600 text-white text-sm font-semibold"
                  >
                    {t.endCall}
                  </button>
                </div>
              </div>
            ) : (
              <PairingPanel
                role={callRole}
                myPeerId={myPeerId}
                sessionCode={sessionCode}
                sessionToken={sessionToken}
                onJoinSession={(code, tok) => {
                  startCall(code, tok);
                  navigateTo("active-call");
                }}
                onCallByCode={(code) => {
                  callByCode(code);
                  navigateTo("active-call");
                }}
                onCallByPhone={(phone) => {
                  callByPhoneNumber(phone);
                  void sendIncomingCallPush({
                    targetPhone: phone,
                    callerName: userProfile?.name || "VocaBridge Caller",
                    sessionCode: sessionCode ?? "",
                    callerPeerId: myPeerId ?? "",
                  });
                  navigateTo("active-call");
                }}
                isConnecting={false}
              />
            )}
          </div>
        </div>
      ) : currentScreen === "history" ? (
        <div className="flex-1 overflow-y-auto scrollbar-thin android-canvas">
          <div className="max-w-xl mx-auto px-4 py-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="android-section-label">Recent Spoken Messages</p>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={copyTranscript}
                  disabled={spokenHistory.length === 0 && utterances.length === 0}
                  className="min-h-[40px] px-3 rounded-lg text-xs font-medium text-neutral-600 dark:text-neutral-300 flex items-center gap-1 disabled:opacity-40"
                >
                  {copiedTranscript ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>Copy</span>
                </button>
                {spokenHistory.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSpokenHistory([])}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-red-500"
                    aria-label="Clear history"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {spokenHistory.length === 0 ? (
              <div className="android-group p-8 text-center space-y-3">
                <History className="h-8 w-8 text-neutral-400 mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#111315] dark:text-white">No conversations yet.</p>
                <p className="text-xs text-neutral-500">Your recent conversations will appear here.</p>
                <button
                  type="button"
                  onClick={() => navigateTo("type-to-speak")}
                  className="android-btn-primary mx-auto"
                >
                  Type Your First Message
                </button>
              </div>
            ) : (
              <div className="android-group">
                {spokenHistory.map((item) => (
                  <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm text-[#111315] dark:text-white leading-snug break-words">{item.text}</p>
                      <span className="text-[11px] text-neutral-400">{item.time}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => speak(item.text, speechBcp47)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-teal-700 dark:text-teal-400 active:bg-neutral-100 dark:active:bg-neutral-800 shrink-0"
                      aria-label={`Speak again: ${item.text}`}
                    >
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : currentScreen === "tools" ? (
        <ScreenLayout
          title={t.toolsTitle}
          subtitle={t.toolsSubtitle}
          backLabel={t.back}
          onBack={goBackScreen}
          rightAction={
            isSpeaking ? (
              <button type="button" onClick={handleStopAll} className="min-h-[36px] px-3 rounded-full bg-red-600 text-white text-xs font-semibold">
                {t.stop}
              </button>
            ) : null
          }
        >
          <div className="android-group">
            <button type="button" onClick={() => navigateTo("type-to-speak")} className="android-row min-h-[64px]">
              <div className="flex items-center gap-3.5">
                <MessageSquareText className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.typeToSpeak}</p>
                  <p className="text-xs text-neutral-500">{t.typeToSpeakDesc}</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
            </button>

            <button type="button" onClick={() => navigateTo("quick-phrases")} className="android-row min-h-[64px]">
              <div className="flex items-center gap-3.5">
                <LayoutGrid className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.quickPhrases}</p>
                  <p className="text-xs text-neutral-500">{t.quickPhrasesToolsDesc}</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
            </button>

            <button type="button" onClick={() => navigateTo("picture-board")} className="android-row min-h-[64px]">
              <div className="flex items-center gap-3.5">
                <Grid2X2 className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.pictures}</p>
                  <p className="text-xs text-neutral-500">{t.pictureBoardToolsDesc}</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
            </button>

            <button type="button" onClick={() => navigateTo("sign-to-text")} className="android-row min-h-[64px]">
              <div className="flex items-center gap-3.5">
                <Hand className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.signToText}</p>
                  <p className="text-xs text-neutral-500">{t.signToTextDesc}</p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
            </button>
          </div>

          <div className="pt-2">
            <EmergencyButton
              onPress={handleEmergency}
              onStop={handleStopAll}
              isSpeaking={isSpeaking}
              isConnected={peerState === "connected"}
              lastDelivery={lastEmergencyDelivery}
              lang={lang}
            />
          </div>
        </ScreenLayout>
      ) : currentScreen === "type-to-speak" ? (
        <ScreenLayout
          title={t.typeToSpeak}
          subtitle={t.typeToSpeakDesc}
          backLabel={t.back}
          onBack={goBackScreen}
          rightAction={
            isSpeaking ? (
              <button type="button" onClick={handleStopAll} className="min-h-[36px] px-3 rounded-full bg-red-600 text-white text-xs font-semibold">
                {t.stop}
              </button>
            ) : null
          }
        >
          <div className="android-group p-4">
            <ComposePanel
              value={composeText}
              onChange={setComposeText}
              expandedText={expandedText}
              intentAnalysis={intentAnalysis}
              onExpandedChange={setExpandedText}
              isExpanding={isExpanding}
              isSpeaking={isSpeaking}
              largeText={largeText}
              lang={speechLang}
              tone={tone}
              onToneChange={setTone}
              autoSpeak={autoSpeak}
              onAutoSpeakChange={setAutoSpeak}
              onExpand={handleExpand}
              onSpeak={(txt) => void handleSpeak(txt, "text")}
              onClearExpanded={() => {
                setExpandedText(null);
                setIntentAnalysis(null);
              }}
            />
          </div>
          {suggestions.length > 0 && (
            <div className="android-group p-4">
              <SuggestedReplies
                suggestions={suggestions}
                onSelect={handleSuggestion}
                onTypeOwn={() => {
                  setExpandedText(null);
                  setIntentAnalysis(null);
                }}
                demoMode={suggestDemoMode}
              />
            </div>
          )}
          {lastDelivery && (
            <p className="text-xs text-center text-neutral-500">
              {lastDelivery === "relay"
                ? lastPlaybackStatus === "completed"
                  ? t.spokenOnPartner
                  : lastPlaybackStatus === "speaking"
                  ? t.speakingOnPartner
                  : t.sentToPartner
                : t.playedLocally}
            </p>
          )}
        </ScreenLayout>
      ) : currentScreen === "quick-phrases" ? (
        <ScreenLayout
          title={t.quickPhrases}
          subtitle="Tap any phrase to load it into Type to Speak."
          backLabel={t.back}
          onBack={goBackScreen}
        >
          <div className="android-group p-4">
            <QuickPhrases
              phrases={quickPhrases}
              onSelect={(p) => {
                handleQuickPhrase(p);
                navigateTo("type-to-speak");
              }}
            />
          </div>
        </ScreenLayout>
      ) : currentScreen === "picture-board" ? (
        <ScreenLayout
          title={t.pictures}
          subtitle="Tap any picture card to speak it immediately."
          backLabel={t.back}
          onBack={goBackScreen}
          rightAction={
            isSpeaking ? (
              <button type="button" onClick={handleStopAll} className="min-h-[36px] px-3 rounded-full bg-red-600 text-white text-xs font-semibold">
                {t.stop}
              </button>
            ) : null
          }
        >
          <div className="android-group p-4">
            <VisualTapBoard
              lang={lang}
              isSpeaking={isSpeaking}
              onSpeakCard={(text) => void handleSpeak(text, "picture")}
            />
          </div>
        </ScreenLayout>
      ) : currentScreen === "sign-to-text" ? (
        <ScreenLayout
          title={t.signToText}
          subtitle={t.signToTextDesc}
          backLabel={t.back}
          onBack={goBackScreen}
        >
          <div className="android-group p-4">
            <SignToTextPanel
              lang={lang}
              isConnected={peerState === "connected"}
              isSpeaking={isSpeaking}
              onConfirmAndSend={(text) => void handleSpeak(text, "sign")}
              onSpeakLocally={(text) => void speak(text, speechBcp47, { interrupt: true })}
            />
          </div>
        </ScreenLayout>
      ) : currentScreen === "speech-to-captions" ? (
        <ScreenLayout
          title={t.speechToCaptions}
          subtitle={t.speechToCaptionsDesc}
          backLabel={t.back}
          onBack={goBackScreen}
        >
          <CaptionsPanel
            utterances={utterances}
            interim={interim}
            isListening={isListening}
            sttSupported={sttSupported}
            sttError={sttError}
            isNonspeakingReceiver={selectedRole === "nonspeaking"}
            onStartListening={startListening}
            onStopListening={stopListening}
            onClear={clearUtterances}
            onSendManualCaption={(text) => {
              pushExternalUtterance(text, true);
              if (peerState === "connected" && callRole !== "speaking") {
                sendRelayMessage({
                  type: "caption",
                  id: `man-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  text,
                  isFinal: true,
                  lang: captionLang,
                });
              }
            }}
            peerState={peerState}
          />
          {suggestions.length > 0 && (
            <div className="android-group p-4">
              <SuggestedReplies
                suggestions={suggestions}
                onSelect={(s) => {
                  handleSuggestion(s);
                  navigateTo("type-to-speak");
                }}
                onTypeOwn={() => navigateTo("type-to-speak")}
                demoMode={suggestDemoMode}
              />
            </div>
          )}
        </ScreenLayout>
      ) : currentScreen === "messages" ? (
        <ScreenLayout
          title={t.messagesTitle}
          subtitle={t.messagesDesc}
          backLabel={t.back}
          onBack={goBackScreen}
        >
          <MessagesPanel
            messages={chatMessages}
            peerState={peerState}
            contactLabel={activeContactLabel || undefined}
            isEncrypted={isChatEncrypted}
            lang={lang}
            onSend={handleSendChatMessage}
            onSpeak={(txt) => void speak(txt, speechBcp47, { interrupt: true })}
            onClear={handleClearChatMessages}
            onGoToPair={() => navigateTo("calls")}
          />
        </ScreenLayout>
      ) : currentScreen === "active-call" ? (
        selectedRole === "speaking" ? (
          <ScreenLayout
            title="Live Call"
            subtitle="Speak into your microphone and hear messages from the other person."
            backLabel={t.back}
            onBack={() => {
              if (peerState === "connected" || peerState === "connecting") {
                setShowEndCallConfirm(true);
              } else {
                goBackScreen();
              }
            }}
            rightAction={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => (isVideoOn ? stopVideo() : void startVideo())}
                  className={`min-h-[36px] px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border ${
                    isVideoOn
                      ? "bg-[#0B1D30] text-white border-[#0B1D30] dark:bg-teal-600 dark:border-teal-600"
                      : "bg-white dark:bg-neutral-900 text-[#0B1D30] dark:text-white border-[#E5E7EB] dark:border-neutral-700"
                  }`}
                  aria-label={isVideoOn ? "Turn off video" : "Turn on video"}
                >
                  {isVideoOn ? <VideoOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Video className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{isVideoOn ? "Video Off" : "Video"}</span>
                </button>
                {isSpeaking && (
                  <button type="button" onClick={handleStopAll} className="min-h-[36px] px-3 rounded-full bg-red-600 text-white text-xs font-semibold">
                    {t.stop}
                  </button>
                )}
              </div>
            }
          >
            <LiveVideoPanel
              localVideoStream={localVideoStream}
              remoteVideoStream={remoteVideoStream}
              isVideoOn={isVideoOn}
              videoError={videoError}
              enableGestures={false}
              lang={captionLang}
              onStopVideo={stopVideo}
            />
            <PartnerDashboard
              peerState={peerState}
              myPeerId={myPeerId}
              sessionCode={sessionCode}
              sessionToken={sessionToken}
              onJoinSession={startCall}
              onEndCall={handleEndCall}
              micMuted={micMuted}
              onToggleMicMute={() => setMicMuted(!micMuted)}
              micPermission={micPermission}
              audioBlocked={audioBlocked}
              onUnlockAudio={unlockAudio}
              isListening={isListening}
              sttState={sttState}
              sttError={sttError}
              sttSupported={sttSupported}
              onStartListening={startListening}
              onStopListening={stopListening}
              isSpeaking={isSpeaking}
              ttsError={ttsError}
              onStopSpeaking={handleStopAll}
              onSendManualCaption={(text) => {
                // In speaking mode, the utterances useEffect forwards this once with last.id & captionLang
                pushExternalUtterance(text, true);
                if (peerState === "connected" && callRole !== "speaking") {
                  sendRelayMessage({
                    type: "caption",
                    id: `man-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    text,
                    isFinal: true,
                    lang: captionLang,
                  });
                }
              }}
              utterances={utterances}
              interim={interim}
              captionLang={captionLang}
              onCaptionLangChange={(next) => {
                setCaptionLang(next);
                try {
                  const existing = readStoredSettings() || {};
                  localStorage.setItem("vb-settings", JSON.stringify({ ...existing, captionLang: next }));
                } catch {}
              }}
              receivedSpeech={receivedSpeech}
              error={peerError}
            />
          </ScreenLayout>
        ) : (
          <ScreenLayout
            title="Live Call"
            subtitle="Read incoming captions and send your response."
            backLabel={t.back}
            onBack={() => {
              if (peerState === "connected" || peerState === "connecting") {
                setShowEndCallConfirm(true);
              } else {
                goBackScreen();
              }
            }}
            rightAction={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => (isVideoOn ? stopVideo() : void startVideo())}
                  className={`min-h-[36px] px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border ${
                    isVideoOn
                      ? "bg-[#0B1D30] text-white border-[#0B1D30] dark:bg-teal-600 dark:border-teal-600"
                      : "bg-white dark:bg-neutral-900 text-[#0B1D30] dark:text-white border-[#E5E7EB] dark:border-neutral-700"
                  }`}
                  aria-label={isVideoOn ? "Turn off video" : "Turn on video"}
                >
                  {isVideoOn ? <VideoOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Video className="h-3.5 w-3.5" aria-hidden="true" />}
                  <span>{isVideoOn ? "Video Off" : "Video"}</span>
                </button>
                {isSpeaking && (
                  <button type="button" onClick={handleStopAll} className="min-h-[36px] px-3 rounded-full bg-red-600 text-white text-xs font-semibold">
                    {t.stop}
                  </button>
                )}
              </div>
            }
          >
            <LiveVideoPanel
              localVideoStream={localVideoStream}
              remoteVideoStream={remoteVideoStream}
              isVideoOn={isVideoOn}
              videoError={videoError}
              enableGestures={true}
              lang={speechLang}
              onStopVideo={stopVideo}
              onSendGesture={(text) => void handleSpeak(text, "sign")}
            />
            <div className="android-group px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${
                    peerState === "connected"
                      ? "bg-emerald-500 animate-pulse"
                      : peerState === "connecting"
                      ? "bg-amber-500 animate-pulse"
                      : "bg-neutral-400"
                  }`}
                  aria-hidden="true"
                />
                <span className="font-semibold text-[#0B1D30] dark:text-white truncate">
                  {peerState === "connected"
                    ? "Connected · Live Captions"
                    : peerState === "connecting"
                    ? "Connecting…"
                    : "Local Mode"}
                </span>
              </div>
              <div className="flex items-center gap-1" role="group" aria-label="Caption language">
                {(
                  [
                    { code: "original", label: "Original" },
                    { code: "en", label: "EN" },
                    { code: "te", label: "తెలుగు" },
                    { code: "hi", label: "हिन्दी" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setCaptionDisplayLang(opt.code)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                      captionDisplayLang === opt.code
                        ? "bg-[#0B1D30] text-white dark:bg-teal-600"
                        : "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <CaptionsPanel
              utterances={utterances}
              interim={interim}
              isListening={isListening}
              sttSupported={sttSupported}
              sttError={sttError}
              isNonspeakingReceiver={true}
              onStartListening={startListening}
              onStopListening={stopListening}
              onClear={clearUtterances}
              peerState={peerState}
            />
            {suggestions.length > 0 && (
              <div className="android-group p-4">
                <SuggestedReplies
                  suggestions={suggestions}
                  onSelect={handleSuggestion}
                  onTypeOwn={() => {
                    setExpandedText(null);
                    setIntentAnalysis(null);
                  }}
                  demoMode={suggestDemoMode}
                />
              </div>
            )}
            <div className="android-group p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-neutral-100 dark:border-neutral-800">
                <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                  Reply Language
                </span>
                <div className="flex items-center gap-1" role="group" aria-label="Reply language">
                  {LANGUAGES.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      onClick={() => {
                        setSpeechLang(l.code);
                        setLang(l.code);
                        try {
                          const existing = readStoredSettings() || {};
                          localStorage.setItem("vb-settings", JSON.stringify({ ...existing, speechLang: l.code }));
                        } catch {}
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                        speechLang === l.code
                          ? "bg-[#0B1D30] text-white dark:bg-teal-600"
                          : "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700"
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>
              <ComposePanel
                value={composeText}
                onChange={setComposeText}
                expandedText={expandedText}
                intentAnalysis={intentAnalysis}
                onExpandedChange={setExpandedText}
                isExpanding={isExpanding}
                isSpeaking={isSpeaking}
                largeText={largeText}
                lang={speechLang}
                tone={tone}
                onToneChange={setTone}
                autoSpeak={autoSpeak}
                onAutoSpeakChange={setAutoSpeak}
                onExpand={handleExpand}
                onSpeak={(txt) => void handleSpeak(txt, "text")}
                onClearExpanded={() => {
                  setExpandedText(null);
                  setIntentAnalysis(null);
                }}
              />
            </div>
          </ScreenLayout>
        )
      ) : (
        /* Focused, Clean Android Home Screen (Hairline-grouped rows, zero clutter) */
        <div className="flex-1 overflow-y-auto scrollbar-thin android-canvas">
          <div className="max-w-xl mx-auto px-4 py-4 space-y-5">
            {(peerState === "connected" || peerState === "connecting") && (
              <button
                type="button"
                onClick={() => navigateTo("active-call")}
                className="w-full rounded-2xl bg-emerald-700 text-white px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="text-left">
                  <p className="text-sm font-semibold">
                    {peerState === "connected" ? "Call is Live — Tap to Return" : "Connecting Call…"}
                  </p>
                  <p className="text-xs text-emerald-100">Your call is active.</p>
                </div>
                <ChevronRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                navigateTo(peerState === "connected" || peerState === "connecting" ? "active-call" : "calls")
              }
              className="w-full android-btn-primary py-4 justify-between px-5 rounded-2xl"
            >
              <div className="flex items-center gap-3.5 text-left">
                <Phone className="h-5 w-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-base font-semibold">{t.startCall}</p>
                  <p className="text-xs text-teal-100 font-normal">{t.startCallDesc}</p>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 shrink-0 opacity-80" aria-hidden="true" />
            </button>

            <div className="space-y-2">
              <p className="android-section-label">
                {selectedRole === "nonspeaking" ? t.communicateSection : t.conversationSection}
              </p>

              {selectedRole === "nonspeaking" ? (
                <div className="android-group">
                  <button type="button" onClick={() => navigateTo("type-to-speak")} className="android-row min-h-[64px]">
                    <div className="flex items-center gap-3.5">
                      <MessageSquareText className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.typeMessage}</p>
                        <p className="text-xs text-neutral-500">{t.typeMessageDesc}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
                  </button>

                  <button type="button" onClick={() => navigateTo("quick-phrases")} className="android-row min-h-[64px]">
                    <div className="flex items-center gap-3.5">
                      <LayoutGrid className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.quickPhrases}</p>
                        <p className="text-xs text-neutral-500">{t.quickPhrasesDesc}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
                  </button>

                  <button type="button" onClick={() => navigateTo("tools")} className="android-row min-h-[64px]">
                    <div className="flex items-center gap-3.5">
                      <Grid2X2 className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.toolsTitle}</p>
                        <p className="text-xs text-neutral-500">{t.toolsDescAac}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
                  </button>

                  <button type="button" onClick={() => navigateTo("messages")} className="android-row min-h-[64px]">
                    <div className="flex items-center gap-3.5">
                      <MessageCircle className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.messagesTitle}</p>
                        <p className="text-xs text-neutral-500">{t.messagesDesc}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {unreadCount > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-teal-600 text-white text-[11px] font-bold inline-flex items-center justify-center">
                          {unreadCount}
                        </span>
                      )}
                      <ChevronRight className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                    </div>
                  </button>

                  <button type="button" onClick={() => switchPrimaryTab("contacts")} className="android-row min-h-[64px]">
                    <div className="flex items-center gap-3.5">
                      <Users className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.contacts}</p>
                        <p className="text-xs text-neutral-500">{t.contactsDesc}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <div className="android-group">
                  <button type="button" onClick={() => navigateTo("active-call")} className="android-row min-h-[64px]">
                    <div className="flex items-center gap-3.5">
                      <Volume2 className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.incomingMessages}</p>
                        <p className="text-xs text-neutral-500">{t.incomingMessagesDesc}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
                  </button>

                  <button type="button" onClick={() => navigateTo("tools")} className="android-row min-h-[64px]">
                    <div className="flex items-center gap-3.5">
                      <Grid2X2 className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.toolsTitle}</p>
                        <p className="text-xs text-neutral-500">{t.toolsDescSpeaking}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
                  </button>

                  <button type="button" onClick={() => navigateTo("messages")} className="android-row min-h-[64px]">
                    <div className="flex items-center gap-3.5">
                      <MessageCircle className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.messagesTitle}</p>
                        <p className="text-xs text-neutral-500">{t.messagesDesc}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {unreadCount > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-teal-600 text-white text-[11px] font-bold inline-flex items-center justify-center">
                          {unreadCount}
                        </span>
                      )}
                      <ChevronRight className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                    </div>
                  </button>

                  <button type="button" onClick={() => switchPrimaryTab("contacts")} className="android-row min-h-[64px]">
                    <div className="flex items-center gap-3.5">
                      <Users className="h-5 w-5 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="text-sm font-semibold text-[#111315] dark:text-white">{t.contacts}</p>
                        <p className="text-xs text-neutral-500">{t.contactsDesc}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setShowWalkthrough(true)}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 text-xs font-medium text-neutral-500 hover:text-[#111315] dark:hover:text-white"
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                <span>{t.showGuide}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline"
              >
                <span>{authStatus === "GUEST" ? t.signOutGuest : t.signOut}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Material-3 Style 5-Destination Bottom Navigation (Primary tabs only) */}
      {PRIMARY_TABS.has(currentScreen) && (
        <nav className="android-nav px-2 py-1 shrink-0" aria-label="App bottom navigation">
          <div className="max-w-xl mx-auto grid grid-cols-5 gap-1">
            {[
              { id: "home" as const, label: t.home, Icon: Home },
              { id: "contacts" as const, label: t.contacts, Icon: Users },
              { id: "calls" as const, label: t.calls, Icon: PhoneCall },
              { id: "history" as const, label: t.history, Icon: History },
            ].map(({ id, label, Icon }) => {
              const active = currentScreen === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => switchPrimaryTab(id)}
                  className="min-h-[56px] flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors focus-ring"
                >
                  <span
                    className={`px-4 py-1 rounded-full transition-colors ${
                      active
                        ? "bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300"
                        : "text-neutral-500 dark:text-neutral-400"
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className={active ? "text-teal-800 dark:text-teal-300 font-semibold" : "text-neutral-500 dark:text-neutral-400"}>
                    {label}
                  </span>
                </button>
              );
            })}

            <Link
              href="/app/settings"
              className="min-h-[56px] flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium text-neutral-500 dark:text-neutral-400 focus-ring"
            >
              <span className="px-4 py-1 rounded-full">
                <Settings2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <span>{t.settings}</span>
            </Link>
          </div>
        </nav>
      )}
    </div>
  );
}
