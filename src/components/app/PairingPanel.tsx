"use client";

import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { QrCode, Copy, Check, Phone, Camera, X, Share2, Users, Plus, Trash2, RefreshCw, Search, ShieldCheck, ArrowLeft } from "lucide-react";
import type { CallRole } from "@/lib/usePeer";

interface SavedContact {
  id: string;
  name: string;
  target: string; // phone number or VB-XXXXXX code
}

declare global {
  interface Window {
    VocaBridgeContacts?: {
      hasPermission: () => boolean;
      requestPermission: () => void;
      getContactsJson: () => string;
    };
  }
}

const CONTACTS_KEY = "vb-contacts";

function loadContacts(): SavedContact[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CONTACTS_KEY);
    return raw ? (JSON.parse(raw) as SavedContact[]) : [];
  } catch {
    return [];
  }
}

interface Props {
  role: CallRole;
  myPeerId: string | null;
  sessionCode: string | null;
  sessionToken: string;
  onJoinSession: (codeOrUrl: string, token?: string) => void;
  onCallByCode?: (code: string) => void;
  onCallByPhone?: (phone: string) => void;
  isConnecting: boolean;
}

export function PairingPanel({
  role,
  myPeerId,
  sessionCode,
  sessionToken,
  onJoinSession,
  onCallByCode,
  onCallByPhone,
  isConnecting,
}: Props) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [joinInput, setJoinInput] = useState("");
  const [contactSearch, setContactSearch] = useState("");
  const [contacts, setContacts] = useState<SavedContact[]>(loadContacts);
  const [newName, setNewName] = useState("");
  const [newTarget, setNewTarget] = useState("");
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  const syncAndroidContacts = async () => {
    setSyncNotice(null);
    if (typeof window !== "undefined" && window.VocaBridgeContacts) {
      if (!window.VocaBridgeContacts.hasPermission()) {
        window.VocaBridgeContacts.requestPermission();
        setSyncNotice("Please allow Contacts permission and tap Sync again.");
        return;
      }
      try {
        const raw = window.VocaBridgeContacts.getContactsJson();
        const parsed = JSON.parse(raw) as Array<{ name: string; phone: string }>;
        if (!parsed.length) {
          setSyncNotice("No phone contacts found on this device.");
          return;
        }
        const existingTargets = new Set(contacts.map((c) => c.target));
        const merged = [
          ...contacts,
          ...parsed
            .filter((p) => !existingTargets.has(p.phone))
            .map((p, idx) => ({ id: `dev-${Date.now()}-${idx}`, name: p.name, target: p.phone })),
        ];
        saveContacts(merged);
        setSyncNotice(`Synced ${parsed.length} contacts from phonebook.`);
        return;
      } catch {
        setSyncNotice("Could not read contacts.");
        return;
      }
    }

    const nav = navigator as unknown as {
      contacts?: { select: (props: string[], opts?: { multiple?: boolean }) => Promise<Array<{ name?: string[]; tel?: string[] }>> };
    };
    if (nav.contacts?.select) {
      try {
        const picked = await nav.contacts.select(["name", "tel"], { multiple: true });
        const added = picked
          .map((p, idx) => ({
            id: `web-${Date.now()}-${idx}`,
            name: p.name?.[0] ?? "Contact",
            target: (p.tel?.[0] ?? "").replace(/\D/g, "").slice(-10),
          }))
          .filter((c) => c.target.length >= 7);
        if (added.length) {
          const existingTargets = new Set(contacts.map((c) => c.target));
          saveContacts([...contacts, ...added.filter((a) => !existingTargets.has(a.target))]);
          setSyncNotice(`Added ${added.length} contact(s).`);
        }
      } catch {
        setSyncNotice("Contact picker cancelled.");
      }
      return;
    }

    setSyncNotice("Add contacts manually below with their phone number.");
  };

  const filteredContacts = contacts.filter(
    (c) =>
      c.name.toLowerCase().includes(contactSearch.toLowerCase()) ||
      c.target.toLowerCase().includes(contactSearch.toLowerCase())
  );

  const saveContacts = (next: SavedContact[]) => {
    setContacts(next);
    try {
      localStorage.setItem(CONTACTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  };

  const addContact = () => {
    const name = newName.trim();
    const target = newTarget.trim();
    if (!name || !target) return;
    saveContacts([...contacts, { id: `${Date.now()}`, name, target }]);
    setNewName("");
    setNewTarget("");
  };

  const removeContact = (id: string) => {
    saveContacts(contacts.filter((c) => c.id !== id));
  };
  const [scanError, setScanError] = useState<string | null>(null);
  const [showCameraExplain, setShowCameraExplain] = useState(false);
  const [pendingQr, setPendingQr] = useState<{ raw: string; label: string } | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const oppositeRole = role === "nonspeaking" ? "speaking" : "nonspeaking";
  const inviteUrl =
    typeof window !== "undefined" && myPeerId
      ? `${window.location.origin}/app?role=${oppositeRole}&peer=${encodeURIComponent(myPeerId)}&token=${encodeURIComponent(sessionToken)}`
      : "";

  useEffect(() => {
    if (!inviteUrl) return;
    QRCode.toDataURL(inviteUrl, { width: 200, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [inviteUrl]);

  const copyInvite = () => {
    if (!inviteUrl) return;
    navigator.clipboard.writeText(inviteUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const shareWhatsApp = () => {
    if (!inviteUrl) return;
    const text = `Join my VocaBridge voice session (Code: ${sessionCode ?? ""}): ${inviteUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const inviteFromContacts = async () => {
    if (!inviteUrl) return;
    const nav = navigator as unknown as {
      contacts?: { select: (props: string[], opts?: { multiple?: boolean }) => Promise<Array<{ tel?: string[] }>> };
    };
    let phone = "";
    if (nav.contacts?.select) {
      try {
        const picked = await nav.contacts.select(["name", "tel"], { multiple: false });
        phone = picked[0]?.tel?.[0]?.replace(/[^\d+]/g, "") ?? "";
      } catch {
        // User cancelled or permission denied
      }
    }
    const body = `Join my VocaBridge voice session (${sessionCode ?? ""}): ${inviteUrl}`;
    window.location.href = `sms:${phone}?body=${encodeURIComponent(body)}`;
  };

  const handleParsedJoin = (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    if (clean.includes("peer=")) {
      try {
        const u = new URL(clean);
        const peer = u.searchParams.get("peer") ?? clean;
        const tok = u.searchParams.get("token") ?? undefined;
        onJoinSession(peer, tok);
        return;
      } catch {
        // Fallback to raw
      }
    }
    const digits = clean.replace(/\D/g, "");
    if (digits.length >= 10 && !/^vb-/i.test(clean) && onCallByPhone) {
      onCallByPhone(digits.slice(-10));
      return;
    }
    const strippedCode = clean.toUpperCase().replace(/^VB[-\s]*/, "").replace(/[^A-Z0-9]/g, "");
    if (/^[A-Z0-9]{6,10}$/.test(strippedCode) && onCallByCode) {
      onCallByCode(strippedCode);
      return;
    }
    onJoinSession(clean);
  };

  const stopScanner = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  };

  const formatDetectedLabel = (raw: string): string => {
    try {
      if (raw.includes("peer=")) {
        const u = new URL(raw);
        const peer = u.searchParams.get("peer") ?? raw;
        return peer.toUpperCase();
      }
    } catch {
      // Ignore
    }
    return raw.slice(0, 40);
  };

  const openCameraScanner = async () => {
    setScanError(null);
    setPendingQr(null);
    setShowCameraExplain(false);

    const sttBridge = (window as unknown as {
      VocaBridgeSTT?: { hasCameraPermission?: () => boolean; requestCameraPermission?: () => void };
    }).VocaBridgeSTT;

    if (sttBridge?.hasCameraPermission && !sttBridge.hasCameraPermission()) {
      sttBridge.requestCameraPermission?.();
      setScanError("Please allow Camera permission in the Android prompt, then tap Scan QR Code again.");
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setScanError("Camera access is unavailable on this device. Enter the session code or invite link manually below.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      streamRef.current = stream;
      setScanning(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play().catch(() => {});
        }
      }, 60);

      const win = window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>;
        };
      };
      const detector = win.BarcodeDetector ? new win.BarcodeDetector({ formats: ["qr_code"] }) : null;

      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        const video = videoRef.current;
        if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
          try {
            if (detector) {
              const codes = await detector.detect(video);
              if (codes.length > 0 && codes[0].rawValue) {
                stopScanner();
                setPendingQr({ raw: codes[0].rawValue, label: formatDetectedLabel(codes[0].rawValue) });
                return;
              }
            } else {
              if (!canvasRef.current) {
                canvasRef.current = document.createElement("canvas");
              }
              const canvas = canvasRef.current;
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext("2d", { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const qr = jsQR(imgData.data, imgData.width, imgData.height);
                if (qr?.data) {
                  stopScanner();
                  setPendingQr({ raw: qr.data, label: formatDetectedLabel(qr.data) });
                  return;
                }
              }
            }
          } catch {
            // Ignore single-frame decode errors
          }
        }
        if (streamRef.current) {
          rafRef.current = requestAnimationFrame(() => void tick());
        }
      };
      rafRef.current = requestAnimationFrame(() => void tick());
    } catch {
      setScanError("Camera permission denied or unavailable. Allow Camera access in Android App Settings, or enter the code manually below.");
    }
  };

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const contactsSection = (
    <div className="pt-3 border-t border-neutral-100 dark:border-neutral-800 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wider text-neutral-500">
          Phone Contacts (1-Tap Call)
        </p>
        <button
          type="button"
          onClick={() => void syncAndroidContacts()}
          className="btn-secondary text-xs py-1.5 px-3"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Sync Phone Contacts
        </button>
      </div>

      {syncNotice && (
        <p className="text-xs text-brand-700 dark:text-brand-300 bg-brand-50 dark:bg-brand-900/30 rounded-xl px-3 py-2">
          {syncNotice}
        </p>
      )}

      {contacts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-neutral-200 dark:border-neutral-800 p-5 text-center space-y-1">
          <p className="text-sm font-semibold text-[#0b0b0c] dark:text-white">
            No contacts yet.
          </p>
          <p className="text-xs text-neutral-500">
            Connect with someone using Sync Phone Contacts or add a contact below.
          </p>
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={contactSearch}
              onChange={(e) => setContactSearch(e.target.value)}
              placeholder="Search contacts by name or number…"
              className="input text-xs py-2 pl-9"
              aria-label="Search contacts"
            />
          </div>
          <ul className="space-y-1.5 max-h-56 overflow-y-auto scrollbar-thin" role="list">
            {filteredContacts.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-neutral-50 dark:bg-neutral-900 px-3 py-2 border border-neutral-200/70 dark:border-neutral-800"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#0b0b0c] dark:text-white truncate">{c.name}</p>
                  <p className="text-[11px] font-mono text-neutral-500 truncate">{c.target}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleParsedJoin(c.target)}
                    disabled={isConnecting}
                    className="btn-primary py-1.5 px-3 text-xs"
                  >
                    <Phone className="h-3 w-3" aria-hidden="true" />
                    Call
                  </button>
                  <button
                    type="button"
                    onClick={() => removeContact(c.id)}
                    className="btn-ghost p-1.5 text-neutral-400 hover:text-red-500"
                    aria-label={`Remove ${c.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Name (e.g. Friend)"
          className="input text-xs py-2 flex-1"
          aria-label="New contact name"
        />
        <input
          type="text"
          value={newTarget}
          onChange={(e) => setNewTarget(e.target.value)}
          placeholder="Phone number or VB-code"
          className="input text-xs py-2 flex-1 font-mono"
          aria-label="New contact phone number or code"
        />
        <button
          type="button"
          onClick={addContact}
          disabled={!newName.trim() || !newTarget.trim()}
          className="btn-secondary text-xs py-2 px-3 justify-center"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add
        </button>
      </div>
    </div>
  );

  if (role === "nonspeaking") {
    return (
      <div className="card p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-brand-500" aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-600 dark:text-neutral-300">
              Your Number / Pair
            </span>
          </div>
          {sessionCode && (
            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-[#0b0b0c] dark:text-white">
              {sessionCode}
            </span>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-4">
          {qrDataUrl && (
            <img
              src={qrDataUrl}
              alt={`QR code to join VocaBridge session ${sessionCode ?? ""}`}
              className="h-32 w-32 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-white p-1.5 shrink-0"
            />
          )}
          <div className="space-y-2 text-xs text-neutral-600 dark:text-neutral-400 text-center sm:text-left">
            <p className="leading-relaxed">
              Friends can call your number <strong className="font-mono text-[#0b0b0c] dark:text-white">{sessionCode ?? "…"}</strong> directly from Contacts, or scan this QR code.
            </p>
            <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
              <button
                type="button"
                onClick={copyInvite}
                disabled={!inviteUrl}
                className="btn-secondary text-xs py-2 px-3.5"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy Link"}
              </button>
              <button
                type="button"
                onClick={shareWhatsApp}
                disabled={!inviteUrl}
                className="btn-secondary text-xs py-2 px-3.5"
              >
                <Share2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                WhatsApp
              </button>
              <button
                type="button"
                onClick={inviteFromContacts}
                disabled={!inviteUrl}
                className="btn-secondary text-xs py-2 px-3.5"
                title="Pick a phone contact and send SMS invite"
              >
                <Users className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                SMS Invite
              </button>
            </div>
          </div>
        </div>

        {contactsSection}
      </div>
    );
  }

  // Partner Mode pairing UI
  return (
    <div className="card p-5 space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-[#0b0b0c] dark:text-white">
          Connect to AAC Device
        </h2>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          Scan the QR code displayed on the AAC phone, or enter the 6-character session code.
        </p>
      </div>

      {pendingQr ? (
        <div className="rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-3">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 text-sm font-bold">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>QR Code Detected</span>
          </div>
          <p className="text-xs text-neutral-700 dark:text-neutral-200 font-mono break-all">
            Session: {pendingQr.label}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                const raw = pendingQr.raw;
                setPendingQr(null);
                handleParsedJoin(raw);
              }}
              className="flex-1 min-h-[44px] btn-primary justify-center text-sm"
            >
              Connect Now
            </button>
            <button
              type="button"
              onClick={() => {
                setPendingQr(null);
                void openCameraScanner();
              }}
              className="min-h-[44px] px-4 btn-secondary text-xs"
            >
              Scan Again
            </button>
          </div>
        </div>
      ) : showCameraExplain ? (
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setShowCameraExplain(false)}
              className="min-h-[40px] px-2 inline-flex items-center gap-1 text-xs font-semibold text-neutral-600 dark:text-neutral-300"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>
            <span className="text-xs font-bold text-[#0b0b0c] dark:text-white">Camera Permission</span>
            <span className="w-10" />
          </div>
          <p className="text-xs text-neutral-600 dark:text-neutral-300">
            VocaBridge uses your camera only to scan the QR code on the other phone. Nothing is recorded or stored.
          </p>
          <button
            type="button"
            onClick={() => void openCameraScanner()}
            className="w-full min-h-[44px] btn-primary justify-center text-sm"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            Allow Camera &amp; Scan
          </button>
        </div>
      ) : scanning ? (
        <div className="space-y-2">
          <div className="relative rounded-2xl overflow-hidden bg-black aspect-video max-h-64 mx-auto">
            <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
            <div className="absolute inset-x-0 bottom-2 flex justify-center">
              <span className="rounded-full bg-black/70 text-white px-3 py-1 text-[11px] font-medium">
                Scanning for QR code…
              </span>
            </div>
            <button
              type="button"
              onClick={stopScanner}
              className="absolute top-2 right-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-full bg-black/70 text-white p-2"
              aria-label="Cancel camera scanner"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={stopScanner}
            className="w-full min-h-[44px] btn-secondary justify-center text-xs"
          >
            Cancel Scanning
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowCameraExplain(true)}
          className="btn-secondary w-full min-h-[48px] justify-center text-sm"
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
          Scan QR Code with Camera
        </button>
      )}

      {scanError && (
        <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/30 rounded-xl p-3">
          {scanError}
        </p>
      )}

      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={joinInput}
          onChange={(e) => setJoinInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleParsedJoin(joinInput)}
          placeholder="Enter phone number or VB-code…"
          className="input flex-1 text-sm py-3 font-mono"
          aria-label="Phone number, session code, or invite link"
        />
        <button
          type="button"
          onClick={() => handleParsedJoin(joinInput)}
          disabled={!joinInput.trim() || isConnecting}
          className="btn-primary py-3 px-6 justify-center text-sm"
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
          {isConnecting ? "Calling…" : "Call"}
        </button>
      </div>

      {contactsSection}
    </div>
  );
}
