/**
 * /lib/usePeer.ts
 * VocaBridge Live Relay — PeerJS WebRTC audio + DataChannel relay.
 *
 * - Generates a short session code (e.g. VB-7K9P2M) and a temporary session token
 *   to prevent unauthorized session joining.
 * - Mixes synthesized TTS audio directly into the outgoing WebRTC MediaStream
 *   via AudioContext + MediaStreamAudioDestinationNode so the other participant
 *   hears it as actual call audio (without duplicating on the sender's speaker).
 * - Uses echoCancellation, noiseSuppression, and autoGainControl on microphone capture.
 * - Handles mobile autoplay restrictions and full AudioContext/track cleanup on disconnect.
 */
"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import type Peer from "peerjs";
import type { DataConnection, MediaConnection } from "peerjs";

export type PeerState = "idle" | "connecting" | "connected" | "error";
export type CallRole = "nonspeaking" | "speaking";

export type RelayMessage =
  | { type: "auth"; token: string }
  | { type: "auth-ok" }
  | { type: "auth-rejected" }
  | { type: "auth-expired" }
  | { type: "caption"; id?: string; text: string; isFinal: boolean; lang?: string }
  | { type: "relay-utterance"; id: string; text: string; lang: string; rate: number; pitch: number; source?: "sign" | "text" | "picture" }
  | { type: "utterance-status"; id: string; status: "speaking" | "completed" | "stopped" | "error"; detail?: string }
  | { type: "relay-stop" }
  | { type: "video-stop" }
  | { type: "e2ee-key"; pubKeyJwk: JsonWebKey }
  | { type: "chat-message"; id: string; text: string; senderName?: string; timestamp: number; encrypted?: boolean; iv?: string }
  | { type: "phone-auth"; callerPhone: string; callerName?: string }
  | { type: "code-auth"; callerCode?: string; callerName?: string };

export interface UsePeerOptions {
  enabled?: boolean;
  role: CallRole;
  userPhone?: string;
  userName?: string;
  onRemoteAudio?: (stream: MediaStream) => void;
  onRelayMessage?: (msg: RelayMessage) => void;
}

export interface IncomingCallerInfo {
  peerId: string;
  name?: string;
  phone?: string;
}

export interface UsePeerResult {
  myPeerId: string | null;
  sessionCode: string | null;
  sessionToken: string;
  peerState: PeerState;
  incomingCallFrom: IncomingCallerInfo | null;
  acceptIncomingCall: (chosenRole: CallRole) => Promise<void>;
  rejectIncomingCall: () => void;
  remoteStream: MediaStream | null;
  localStream: MediaStream | null;
  localVideoStream: MediaStream | null;
  remoteVideoStream: MediaStream | null;
  isVideoOn: boolean;
  videoError: string | null;
  startVideo: () => Promise<void>;
  stopVideo: () => void;
  micMuted: boolean;
  micPermission: "prompt" | "granted" | "denied";
  audioBlocked: boolean;
  unlockAudio: () => void;
  setMicMuted: (muted: boolean) => void;
  startCall: (targetCodeOrId: string, expectedToken?: string) => void;
  callByCode: (code: string) => void;
  callByPhoneNumber: (phone: string) => void;
  connectForMessages: (targetCodeOrId: string, expectedToken?: string) => void;
  endCall: () => void;
  routeAudioToCall: (audio: HTMLAudioElement) => void;
  sendRelayMessage: (msg: RelayMessage) => void;
  error: string | null;
  demoMode: boolean;
}

function generateShortCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

const SESSION_TTL_MS = 15 * 60 * 1000;

function generateToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 16);
  }
  return Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
}

export function normalizePeerTarget(codeOrId: string): string {
  const clean = codeOrId.trim();
  if (!clean) return "";
  if (/^vb-tel-\d+$/i.test(clean)) {
    return clean.toLowerCase();
  }
  const stripped = clean
    .toUpperCase()
    .replace(/^VB[-\s]*/, "")
    .replace(/[^A-Z0-9]/g, "");
  if (/^[A-Z0-9]{6,10}$/.test(stripped)) {
    return `vb-${stripped.toLowerCase()}`;
  }
  return clean.toLowerCase();
}

const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];

export function usePeer({ enabled = true, role, userPhone, userName, onRemoteAudio, onRelayMessage }: UsePeerOptions): UsePeerResult {
  const peerRef = useRef<Peer | null>(null);
  const phonePeerRef = useRef<Peer | null>(null);
  const callRef = useRef<MediaConnection | null>(null);
  const pendingCallRef = useRef<MediaConnection | null>(null);
  const videoCallRef = useRef<MediaConnection | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const dataConnRef = useRef<DataConnection | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const relayDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const micGainRef = useRef<GainNode | null>(null);
  const remoteAudioElRef = useRef<HTMLAudioElement | null>(null);
  const routedAudioElsRef = useRef<WeakSet<HTMLAudioElement>>(new WeakSet());
  const [sessionToken, setSessionToken] = useState<string>(generateToken);
  const sessionTokenRef = useRef<string>(sessionToken);
  const sessionExpiresAtRef = useRef<number>(0);
  const authorizedPeersRef = useRef<Set<string>>(new Set());
  const seenMessageIdsRef = useRef<Set<string>>(new Set());

  const onRemoteAudioRef = useRef(onRemoteAudio);
  const onRelayMessageRef = useRef(onRelayMessage);
  useEffect(() => {
    onRemoteAudioRef.current = onRemoteAudio;
    onRelayMessageRef.current = onRelayMessage;
    sessionTokenRef.current = sessionToken;
  }, [onRemoteAudio, onRelayMessage, sessionToken]);

  const [myPeerId, setMyPeerId] = useState<string | null>(null);
  const [sessionCode, setSessionCode] = useState<string | null>(null);
  const [peerState, setPeerState] = useState<PeerState>("idle");
  const [incomingCallFrom, setIncomingCallFrom] = useState<IncomingCallerInfo | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [localVideoStream, setLocalVideoStream] = useState<MediaStream | null>(null);
  const [remoteVideoStream, setRemoteVideoStream] = useState<MediaStream | null>(null);
  const [isVideoOn, setIsVideoOn] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [micMuted, setMicMutedState] = useState<boolean>(role === "nonspeaking");
  const [micPermission, setMicPermission] = useState<"prompt" | "granted" | "denied">("prompt");
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState(false);

  const setMicMuted = useCallback((muted: boolean) => {
    setMicMutedState(muted);
    if (micGainRef.current) {
      micGainRef.current.gain.value = muted ? 0 : 1;
    }
  }, []);

  useEffect(() => {
    if (micGainRef.current) {
      micGainRef.current.gain.value = role === "nonspeaking" ? 0 : 1;
    }
  }, [role]);

  const unlockAudio = useCallback(() => {
    if (remoteAudioElRef.current) {
      remoteAudioElRef.current
        .play()
        .then(() => setAudioBlocked(false))
        .catch(() => setAudioBlocked(true));
    }
    if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
      void audioCtxRef.current.resume();
    }
  }, []);

  const attachRemoteAudio = useCallback((stream: MediaStream) => {
    setRemoteStream(stream);
    if (typeof window !== "undefined") {
      if (!remoteAudioElRef.current) {
        const el = new Audio();
        el.autoplay = true;
        remoteAudioElRef.current = el;
      }
      remoteAudioElRef.current.srcObject = stream;
      remoteAudioElRef.current.play().then(
        () => setAudioBlocked(false),
        () => setAudioBlocked(true)
      );
    }
    onRemoteAudioRef.current?.(stream);
  }, []);

  const cleanupResources = useCallback(() => {
    dataConnRef.current?.close();
    dataConnRef.current = null;
    callRef.current?.close();
    callRef.current = null;
    videoCallRef.current?.close();
    videoCallRef.current = null;
    videoStreamRef.current?.getTracks().forEach((t) => t.stop());
    videoStreamRef.current = null;
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    if (remoteAudioElRef.current) {
      remoteAudioElRef.current.srcObject = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      void audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    relayDestRef.current = null;
    micGainRef.current = null;
    authorizedPeersRef.current.clear();
    seenMessageIdsRef.current.clear();
    setLocalStream(null);
    setRemoteStream(null);
    setLocalVideoStream(null);
    setRemoteVideoStream(null);
    setIsVideoOn(false);
    setVideoError(null);
    setAudioBlocked(false);
  }, []);

  const setupDataConnection = useCallback((conn: DataConnection, outgoingToken?: string) => {
    dataConnRef.current = conn;

    conn.on("open", () => {
      if (outgoingToken) {
        conn.send({ type: "auth", token: outgoingToken });
      }
    });

    conn.on("data", (raw) => {
      if (!raw || typeof raw !== "object" || !("type" in raw)) return;
      const msg = raw as RelayMessage;

      if (msg.type === "auth") {
        if (sessionExpiresAtRef.current > 0 && Date.now() > sessionExpiresAtRef.current) {
          conn.send({ type: "auth-expired" });
          setTimeout(() => {
            conn.close();
            callRef.current?.close();
          }, 100);
          return;
        }
        if (Boolean(msg.token) && Boolean(sessionTokenRef.current) && msg.token === sessionTokenRef.current) {
          authorizedPeersRef.current.add(conn.peer);
          conn.send({ type: "auth-ok" });
          setPeerState("connected");
        } else {
          conn.send({ type: "auth-rejected" });
          setTimeout(() => {
            conn.close();
            callRef.current?.close();
          }, 100);
        }
        return;
      }
      if (msg.type === "auth-expired") {
        setError("Session invitation expired. Ask your partner for a new QR code or session code.");
        setPeerState("error");
        cleanupResources();
        return;
      }
      if (msg.type === "auth-rejected") {
        setError("Unauthorized or invalid session token. Please re-scan the QR code.");
        setPeerState("error");
        cleanupResources();
        return;
      }
      if (msg.type === "auth-ok") {
        authorizedPeersRef.current.add(conn.peer);
        setPeerState("connected");
        return;
      }
      if (msg.type === "phone-auth" || msg.type === "code-auth") {
        // Authorize direct phone-number or 6-char VB-code internet call from another open VocaBridge app
        authorizedPeersRef.current.add(conn.peer);
        conn.send({ type: "auth-ok" });
        return;
      }
      if (msg.type === "video-stop") {
        videoCallRef.current?.close();
        videoCallRef.current = null;
        setRemoteVideoStream(null);
        return;
      }

      // Reject relay messages from peers that have not authenticated
      if (!authorizedPeersRef.current.has(conn.peer)) return;

      // Deduplicate by message id to prevent replay/double speech
      if ("id" in msg && typeof msg.id === "string" && msg.id.length > 0) {
        if (seenMessageIdsRef.current.has(msg.id)) return;
        seenMessageIdsRef.current.add(msg.id);
        if (seenMessageIdsRef.current.size > 200) {
          const first = seenMessageIdsRef.current.values().next().value;
          if (first) seenMessageIdsRef.current.delete(first);
        }
      }

      onRelayMessageRef.current?.(msg);
    });

    conn.on("close", () => {
      if (dataConnRef.current === conn) {
        dataConnRef.current = null;
        authorizedPeersRef.current.delete(conn.peer);
        setPeerState((prev) => (prev === "connected" ? "idle" : prev));
      }
    });
  }, [cleanupResources]);

  const createOutgoingRelayStream = useCallback(async (overrideRole?: CallRole): Promise<MediaStream> => {
    const activeRole = overrideRole ?? role;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = audioCtxRef.current ?? new AudioCtx();
    if (ctx.state === "suspended") await ctx.resume();
    audioCtxRef.current = ctx;

    const dest = ctx.createMediaStreamDestination();
    relayDestRef.current = dest;

    const nativeSttActive =
      typeof window !== "undefined" &&
      Boolean((window as unknown as { VocaBridgeSTT?: { isAvailable?: () => boolean } }).VocaBridgeSTT?.isAvailable?.());

    // On Android APK (native SpeechRecognizer) or in nonspeaking AAC mode,
    // avoid holding hardware mic via WebView getUserMedia so SpeechRecognizer
    // has exclusive, reliable mic access for live captions.
    if (activeRole === "nonspeaking" || nativeSttActive) {
      setMicPermission("granted");
      const osc = ctx.createOscillator();
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;
      osc.connect(silentGain);
      silentGain.connect(dest);
      osc.start();
      setLocalStream(dest.stream);
      return dest.stream;
    }

    try {
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      setMicPermission("granted");
      micStreamRef.current = micStream;
      const micSrc = ctx.createMediaStreamSource(micStream);
      const gain = ctx.createGain();
      gain.gain.value = 1;
      micGainRef.current = gain;
      micSrc.connect(gain);
      gain.connect(dest);
    } catch {
      setMicPermission("denied");
      const osc = ctx.createOscillator();
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;
      osc.connect(silentGain);
      silentGain.connect(dest);
      osc.start();
    }

    setLocalStream(dest.stream);
    return dest.stream;
  }, [role]);

  /**
   * Routes synthesized TTS HTMLAudioElement directly into the WebRTC outgoing call stream.
   * When connected in a call, it routes ONLY to relayDest (the remote phone) to avoid
   * echo/feedback on the AAC phone; when in local Speaker Mode, plays normally locally.
   */
  const routeAudioToCall = useCallback(
    (audio: HTMLAudioElement) => {
      const ctx = audioCtxRef.current;
      const dest = relayDestRef.current;
      if (!ctx || !dest || peerState !== "connected") return;
      if (routedAudioElsRef.current.has(audio)) return;
      try {
        if (ctx.state === "suspended") void ctx.resume();
        const source = ctx.createMediaElementSource(audio);
        routedAudioElsRef.current.add(audio);
        source.connect(dest);
      } catch {
        // Fallback: audio still plays via HTMLAudioElement
      }
    },
    [peerState]
  );

  const sendRelayMessage = useCallback((msg: RelayMessage) => {
    const conn = dataConnRef.current;
    if (conn && conn.open) {
      conn.send(msg);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let destroyed = false;

    async function init() {
      const { default: PeerConstructor } = await import("peerjs");
      // Always generate a random, unpredictable temporary 6-char PeerJS ID (never a phone number)
      const code = generateShortCode();
      const peerId = `vb-${code.toLowerCase()}`;

      const peer = new PeerConstructor(peerId, {
        host: "0.peerjs.com",
        port: 443,
        secure: true,
        debug: process.env.NODE_ENV === "development" ? 1 : 0,
        config: { iceServers: ICE_SERVERS },
      });
      peerRef.current = peer;

      peer.on("open", (id) => {
        if (!destroyed) {
          sessionExpiresAtRef.current = Date.now() + SESSION_TTL_MS;
          setMyPeerId(id);
          setSessionCode(`VB-${code}`);
          setDemoMode(false);
          setError(null);
          setPeerState("idle");
        }
      });

      peer.on("disconnected", () => {
        if (!destroyed && !peer.destroyed) {
          setTimeout(() => {
            if (!destroyed && !peer.destroyed && peer.disconnected) {
              try {
                peer.reconnect();
              } catch {
                // Ignore reconnect errors; handled by peer.on("error")
              }
            }
          }, 1000);
        }
      });

      peer.on("connection", (conn) => {
        if (!destroyed) setupDataConnection(conn);
      });

      peer.on("error", (err) => {
        if (!destroyed) {
          console.warn("PeerJS error:", err.type, err.message);
          if (err.type === "peer-unavailable") {
            setError("Partner device not found. Make sure the other phone is open and check the QR code or session code.");
            setPeerState("error");
            return;
          }
          if (err.type === "network" || err.type === "server-error" || err.type === "socket-error" || err.type === "socket-closed") {
            setError("Signaling connection interrupted. Check your internet and try again.");
            setPeerState("error");
            if (!peer.destroyed && peer.disconnected) {
              try {
                peer.reconnect();
              } catch {
                // Ignore
              }
            }
            return;
          }
          setError(`Connection error: ${err.message}`);
          setPeerState("error");
        }
      });

      peer.on("call", (incomingCall) => {
        const meta = incomingCall.metadata as { type?: string; token?: string; callerName?: string; callerPhone?: string } | undefined;
        // Handle optional live video relay from an already-authorized partner
        if (meta?.type === "video-relay") {
          const matchesActivePartner =
            authorizedPeersRef.current.has(incomingCall.peer) ||
            incomingCall.peer === callRef.current?.peer ||
            incomingCall.peer === dataConnRef.current?.peer;
          if (!matchesActivePartner) {
            incomingCall.close();
            return;
          }
          authorizedPeersRef.current.add(incomingCall.peer);
          videoCallRef.current?.close();
          videoCallRef.current = incomingCall;
          incomingCall.answer(videoStreamRef.current ?? undefined);
          incomingCall.on("stream", (remoteVid) => {
            if (remoteVid.getVideoTracks().length > 0) {
              setRemoteVideoStream(remoteVid);
            }
          });
          incomingCall.on("close", () => {
            if (videoCallRef.current === incomingCall) {
              videoCallRef.current = null;
              setRemoteVideoStream(null);
            }
          });
          return;
        }
        if (meta?.type === "code-call") {
          // Hold incoming 6-char VB-code call and ring until accepted or declined
          pendingCallRef.current = incomingCall;
          setIncomingCallFrom({
            peerId: incomingCall.peer.replace(/^vb-tel-/, "").toUpperCase(),
            name: meta?.callerName,
            phone: meta?.callerPhone,
          });
          incomingCall.on("close", () => {
            if (pendingCallRef.current === incomingCall) {
              pendingCallRef.current = null;
              setIncomingCallFrom(null);
            }
            if (callRef.current === incomingCall && !destroyed) {
              cleanupResources();
              setPeerState("idle");
            }
          });
          return;
        }
        if (
          !meta?.token ||
          !sessionTokenRef.current ||
          meta.token !== sessionTokenRef.current ||
          (sessionExpiresAtRef.current > 0 && Date.now() > sessionExpiresAtRef.current)
        ) {
          console.warn("Rejected unauthorized or expired MediaConnection attempt.");
          incomingCall.close();
          return;
        }
        // Hold incoming call and ring until the user lifts (accepts) or declines
        pendingCallRef.current = incomingCall;
        setIncomingCallFrom({
          peerId: incomingCall.peer.replace(/^vb-tel-/, "").toUpperCase(),
          name: meta?.callerName,
          phone: meta?.callerPhone,
        });

        incomingCall.on("close", () => {
          if (pendingCallRef.current === incomingCall) {
            pendingCallRef.current = null;
            setIncomingCallFrom(null);
          }
          if (callRef.current === incomingCall && !destroyed) {
            cleanupResources();
            setPeerState("idle");
          }
        });
      });
    }

    init().catch((e) => {
      console.warn("PeerJS init failed; switching to local speaker mode:", e);
      setDemoMode(true);
      const code = generateShortCode();
      setSessionCode(`VB-${code}`);
      setMyPeerId(`vb-${code.toLowerCase()}`);
    });

    return () => {
      destroyed = true;
      cleanupResources();
      peerRef.current?.destroy();
    };
  }, [enabled, attachRemoteAudio, cleanupResources, createOutgoingRelayStream, setupDataConnection]);

  const startCall = useCallback(
    async (targetCodeOrId: string, expectedToken?: string) => {
      const targetId = normalizePeerTarget(targetCodeOrId);
      if (!targetId) return;
      if (!expectedToken || !expectedToken.trim()) {
        setError("A valid invitation token is required to join a session. Scan the QR code or paste the full invitation link.");
        setPeerState("error");
        return;
      }
      if (!peerRef.current || peerRef.current.destroyed) {
        setError("Signaling server unavailable. Check your network connection or use Local Speaker Mode.");
        setPeerState("error");
        return;
      }
      if (peerRef.current.disconnected) {
        try {
          peerRef.current.reconnect();
        } catch {
          // Will surface via peer.on("error") if still offline
        }
      }
      try {
        setError(null);
        setPeerState("connecting");
        const outStream = await createOutgoingRelayStream();

        const dataConn = peerRef.current.connect(targetId, { reliable: true });
        setupDataConnection(dataConn, expectedToken.trim());

        const call = peerRef.current.call(targetId, outStream, {
          metadata: {
            token: expectedToken.trim(),
            callerName: userName || undefined,
            callerPhone: userPhone ? userPhone.replace(/\D/g, "").slice(-10) : undefined,
          },
        });
        callRef.current = call;

        call.on("stream", (remote) => {
          attachRemoteAudio(remote);
          if (authorizedPeersRef.current.has(targetId)) {
            setPeerState("connected");
          }
        });
        call.on("close", () => {
          cleanupResources();
          setPeerState("idle");
        });
        call.on("error", (err) => {
          setError(`WebRTC error (STUN/NAT may be blocked on this network): ${err.message}`);
          setPeerState("error");
        });
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Failed to start call";
        setError(msg);
        setPeerState("error");
      }
    },
    [attachRemoteAudio, cleanupResources, createOutgoingRelayStream, setupDataConnection, userName, userPhone]
  );

  const acceptIncomingCall = useCallback(
    async (chosenRole: CallRole) => {
      const incomingCall = pendingCallRef.current;
      if (!incomingCall) return;
      pendingCallRef.current = null;
      setIncomingCallFrom(null);
      try {
        authorizedPeersRef.current.add(incomingCall.peer);
        const outStream = await createOutgoingRelayStream(chosenRole);
        setMicMutedState(chosenRole === "nonspeaking");
        incomingCall.answer(outStream);
        callRef.current = incomingCall;
        if (dataConnRef.current?.open) {
          setPeerState("connected");
        }

        incomingCall.on("stream", (remote) => {
          attachRemoteAudio(remote);
        });
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : "Audio setup failed";
        setError(msg);
        setPeerState("error");
      }
    },
    [attachRemoteAudio, createOutgoingRelayStream]
  );

  const stopVideo = useCallback(() => {
    videoCallRef.current?.close();
    videoCallRef.current = null;
    videoStreamRef.current?.getTracks().forEach((t) => t.stop());
    videoStreamRef.current = null;
    setLocalVideoStream(null);
    setIsVideoOn(false);
    setVideoError(null);
    const conn = dataConnRef.current;
    if (conn && conn.open) {
      conn.send({ type: "video-stop" });
    }
  }, []);

  const startVideo = useCallback(async () => {
    setVideoError(null);
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setVideoError("Camera is not available on this device.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 480 },
          height: { ideal: 360 },
          frameRate: { ideal: 15, max: 20 },
        },
        audio: false,
      });
      videoStreamRef.current?.getTracks().forEach((t) => t.stop());
      videoStreamRef.current = stream;
      setLocalVideoStream(stream);
      setIsVideoOn(true);

      const remotePeerId = dataConnRef.current?.peer ?? callRef.current?.peer;
      if (peerRef.current && !peerRef.current.destroyed && remotePeerId) {
        authorizedPeersRef.current.add(remotePeerId);
        // Only close the existing video call if we're starting a new outgoing one
        const oldCall = videoCallRef.current;
        const vCall = peerRef.current.call(remotePeerId, stream, {
          metadata: { type: "video-relay", token: sessionTokenRef.current },
        });
        videoCallRef.current = vCall;
        if (oldCall && oldCall !== vCall) {
          oldCall.close();
        }
        vCall.on("stream", (remoteVid) => {
          if (remoteVid.getVideoTracks().length > 0) {
            setRemoteVideoStream(remoteVid);
          }
        });
        vCall.on("close", () => {
          if (videoCallRef.current === vCall) {
            videoCallRef.current = null;
            setRemoteVideoStream(null);
          }
        });
        vCall.on("error", () => {
          setVideoError("Could not connect partner video. Make sure the call is connected.");
        });
      }
    } catch {
      setVideoError("Camera permission denied or camera unavailable.");
      setIsVideoOn(false);
    }
  }, []);

  // Secondary listener peer registered as vb-tel-<last10digits> for WhatsApp-like phone-number internet calling
  useEffect(() => {
    if (!enabled) return;
    const digits = (userPhone ?? "").replace(/\D/g, "").slice(-10);
    if (digits.length !== 10) return;

    let destroyed = false;
    async function initPhonePeer() {
      const { default: PeerJS } = await import("peerjs");
      if (destroyed) return;
      const phonePeer = new PeerJS(`vb-tel-${digits}`, {
        config: { iceServers: ICE_SERVERS },
        debug: 0,
      });
      phonePeerRef.current = phonePeer;

      phonePeer.on("connection", (conn) => {
        setupDataConnection(conn);
      });

      phonePeer.on("call", (incomingCall) => {
        const meta = incomingCall.metadata as { type?: string; callerName?: string; callerPhone?: string } | undefined;
        if (meta?.type === "video-relay") {
          const matchesActivePartner =
            authorizedPeersRef.current.has(incomingCall.peer) ||
            incomingCall.peer === callRef.current?.peer ||
            incomingCall.peer === dataConnRef.current?.peer;
          if (!matchesActivePartner) {
            incomingCall.close();
            return;
          }
          authorizedPeersRef.current.add(incomingCall.peer);
          videoCallRef.current?.close();
          videoCallRef.current = incomingCall;
          incomingCall.answer(videoStreamRef.current ?? undefined);
          incomingCall.on("stream", (remoteVid) => {
            if (remoteVid.getVideoTracks().length > 0) setRemoteVideoStream(remoteVid);
          });
          incomingCall.on("close", () => {
            if (videoCallRef.current === incomingCall) {
              videoCallRef.current = null;
              setRemoteVideoStream(null);
            }
          });
          return;
        }
        // Hold incoming phone-number call and ring (sound + vibration) until accepted or declined
        pendingCallRef.current = incomingCall;
        setIncomingCallFrom({
          peerId: incomingCall.peer.replace(/^vb-tel-/, "").toUpperCase(),
          name: meta?.callerName,
          phone: meta?.callerPhone || incomingCall.peer.replace(/^vb-tel-/, ""),
        });
        incomingCall.on("close", () => {
          if (pendingCallRef.current === incomingCall) {
            pendingCallRef.current = null;
            setIncomingCallFrom(null);
          }
          if (callRef.current === incomingCall && !destroyed) {
            cleanupResources();
            setPeerState("idle");
          }
        });
      });

      phonePeer.on("error", () => {
        // Silently ignore (e.g. if another tab already holds vb-tel-<digits>); QR pairing stays active
      });
    }

    initPhonePeer().catch(() => {});

    return () => {
      destroyed = true;
      phonePeerRef.current?.destroy();
      phonePeerRef.current = null;
    };
  }, [enabled, userPhone, cleanupResources, setupDataConnection]);

  // Direct 6-character code calling (enter VB-XXXXXX or XXXXXX -> rings the other phone immediately)
  const callByCode = useCallback(
    async (rawCode: string) => {
      const targetId = normalizePeerTarget(rawCode);
      if (!targetId) {
        setError("Please enter a valid 6-character VocaBridge code.");
        setPeerState("error");
        return;
      }
      const activePeer = peerRef.current;
      if (!activePeer || activePeer.destroyed) {
        setError("Signaling server unavailable. Check your internet connection.");
        setPeerState("error");
        return;
      }
      if (activePeer.disconnected) {
        try {
          activePeer.reconnect();
        } catch {
          // Ignore
        }
      }
      const myPhone = (userPhone ?? "").replace(/\D/g, "").slice(-10);
      try {
        setError(null);
        setPeerState("connecting");
        const outStream = await createOutgoingRelayStream();

        const dataConn = activePeer.connect(targetId, { reliable: true });
        dataConnRef.current = dataConn;
        dataConn.on("open", () => {
          authorizedPeersRef.current.add(targetId);
          dataConn.send({
            type: "code-auth",
            callerCode: sessionCode || undefined,
            callerName: userName || undefined,
          });
        });
        setupDataConnection(dataConn);

        const call = activePeer.call(targetId, outStream, {
          metadata: {
            type: "code-call",
            callerName: userName || undefined,
            callerPhone: myPhone || undefined,
          },
        });
        callRef.current = call;

        call.on("stream", (remote) => {
          attachRemoteAudio(remote);
          if (authorizedPeersRef.current.has(targetId)) {
            setPeerState("connected");
          }
        });
        call.on("close", () => {
          if (callRef.current === call) {
            cleanupResources();
            setPeerState("idle");
          }
        });
        call.on("error", (err) => {
          setError(`Code call error: ${err.message}`);
          setPeerState("error");
        });
      } catch {
        setError("Could not call that code. Make sure the other device has VocaBridge open.");
        setPeerState("error");
      }
    },
    [attachRemoteAudio, cleanupResources, createOutgoingRelayStream, sessionCode, setupDataConnection, userName, userPhone]
  );

  const callByPhoneNumber = useCallback(
    async (phone: string) => {
      const digits = phone.replace(/\D/g, "").slice(-10);
      if (digits.length !== 10) {
        setError("Please enter a valid 10-digit phone number.");
        setPeerState("error");
        return;
      }
      const activePeer = peerRef.current;
      if (!activePeer || activePeer.destroyed) {
        setError("Signaling server unavailable. Check your internet connection.");
        setPeerState("error");
        return;
      }
      if (activePeer.disconnected) {
        try {
          activePeer.reconnect();
        } catch {
          // Ignore
        }
      }
      const targetId = `vb-tel-${digits}`;
      const myPhone = (userPhone ?? "").replace(/\D/g, "").slice(-10);
      try {
        setError(null);
        setPeerState("connecting");
        const outStream = await createOutgoingRelayStream();

        const dataConn = activePeer.connect(targetId, { reliable: true });
        dataConnRef.current = dataConn;
        dataConn.on("open", () => {
          authorizedPeersRef.current.add(targetId);
          dataConn.send({
            type: "phone-auth",
            callerPhone: myPhone || "unknown",
            callerName: userName || undefined,
          });
        });
        setupDataConnection(dataConn);

        const call = activePeer.call(targetId, outStream, {
          metadata: {
            type: "phone-call",
            callerName: userName || undefined,
            callerPhone: myPhone || undefined,
          },
        });
        callRef.current = call;

        call.on("stream", (remote) => {
          attachRemoteAudio(remote);
          if (authorizedPeersRef.current.has(targetId)) {
            setPeerState("connected");
          }
        });
        call.on("close", () => {
          if (callRef.current === call) {
            cleanupResources();
            setPeerState("idle");
          }
        });
        call.on("error", (err) => {
          setError(`Phone call error: ${err.message}`);
          setPeerState("error");
        });
      } catch {
        setError("Could not place internet call. Make sure the other phone has VocaBridge open.");
        setPeerState("error");
      }
    },
    [attachRemoteAudio, cleanupResources, createOutgoingRelayStream, setupDataConnection, userName, userPhone]
  );

  const connectForMessages = useCallback(
    (targetCodeOrId: string, expectedToken?: string) => {
      const targetId = normalizePeerTarget(targetCodeOrId);
      if (!targetId) return;
      if (!expectedToken || !expectedToken.trim()) {
        setError("A valid invitation token is required to connect for messaging.");
        setPeerState("error");
        return;
      }
      if (!peerRef.current || peerRef.current.destroyed) {
        setError("Signaling server unavailable. Check your network connection.");
        setPeerState("error");
        return;
      }
      if (peerRef.current.disconnected) {
        try {
          peerRef.current.reconnect();
        } catch {
          // Will surface via peer.on("error")
        }
      }
      setError(null);
      setPeerState("connecting");
      const dataConn = peerRef.current.connect(targetId, { reliable: true });
      setupDataConnection(dataConn, expectedToken.trim());
    },
    [setupDataConnection]
  );

  const rejectIncomingCall = useCallback(() => {
    pendingCallRef.current?.close();
    pendingCallRef.current = null;
    setIncomingCallFrom(null);
  }, []);

  const endCall = useCallback(() => {
    pendingCallRef.current?.close();
    pendingCallRef.current = null;
    setIncomingCallFrom(null);
    cleanupResources();
    const freshToken = generateToken();
    sessionTokenRef.current = freshToken;
    sessionExpiresAtRef.current = Date.now() + SESSION_TTL_MS;
    setSessionToken(freshToken);
    setPeerState("idle");
  }, [cleanupResources]);

  return {
    myPeerId,
    sessionCode,
    sessionToken,
    peerState,
    incomingCallFrom,
    acceptIncomingCall,
    rejectIncomingCall,
    remoteStream,
    localStream,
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
    connectForMessages,
    endCall,
    routeAudioToCall,
    sendRelayMessage,
    error,
    demoMode,
  };
}
