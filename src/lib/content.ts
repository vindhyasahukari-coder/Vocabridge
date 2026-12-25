/**
 * /lib/content.ts
 * ─────────────────────────────────────────────────────────────────────────────
 * SINGLE SOURCE OF TRUTH for VocaBridge feature statuses, pricing, roadmap.
 * Used by: landing page, /roadmap, /business-model, /app UI, README.
 *
 * Status values:
 *   "working"      → Built and working in this build.
 *   "in-dev"       → Scaffolded; UI exists; real integration pending.
 *   "planned"      → Not started; honest placeholder only.
 * ─────────────────────────────────────────────────────────────────────────────
 */

export type FeatureStatus = "working" | "in-dev" | "planned";

export interface Feature {
  id: string;
  title: string;
  description: string;
  status: FeatureStatus;
  category: "call" | "compose" | "accessibility" | "voice" | "privacy" | "advanced";
}

export const FEATURES: Feature[] = [
  // ── CALL ──────────────────────────────────────────────────────────────────
  {
    id: "webrtc-call",
    title: "Browser-to-browser calls",
    description:
      "Start a call and share a link — the other person joins in their browser. No app download, no sign-up.",
    status: "working",
    category: "call",
  },
  {
    id: "live-captions",
    title: "Live captions of the callee",
    description:
      "The callee's speech is transcribed in real time so the user can read and reply.",
    status: "working",
    category: "call",
  },
  {
    id: "callee-disclosure",
    title: "Callee privacy disclosure banner",
    description:
      'The callee sees: "This person is using VocaBridge, an AI voice assistant" as soon as the call connects.',
    status: "working",
    category: "privacy",
  },
  {
    id: "saved-contacts",
    title: "Saved Contacts & 1-Tap Invite",
    description:
      "Save frequent contacts with their VocaBridge code for 1-tap calling, or invite via WhatsApp and SMS.",
    status: "working",
    category: "call",
  },

  // ── COMPOSE ───────────────────────────────────────────────────────────────
  {
    id: "free-text",
    title: "Free-text compose panel",
    description: "Type anything; press Enter (or the Speak button) to send.",
    status: "working",
    category: "compose",
  },
  {
    id: "llm-expand",
    title: "AI smart expand",
    description:
      'Type a fragment like "appt tmrw 5 dr rao cancel"; the AI returns a natural sentence. You see it, edit it, then confirm — the system never speaks without your approval.',
    status: "working",
    category: "compose",
  },
  {
    id: "tone-selector",
    title: "Tone selector",
    description: "Choose Neutral, Polite, Urgent, or Friendly before expanding.",
    status: "working",
    category: "compose",
  },
  {
    id: "quick-phrases",
    title: "Editable quick phrases",
    description:
      'One-tap preset phrases (e.g. "Please repeat", "Yes", "No"). Fully editable in Settings.',
    status: "working",
    category: "compose",
  },
  {
    id: "suggested-replies",
    title: "AI suggested replies",
    description:
      "After each callee utterance, three one-tap reply options appear. Selecting one loads it into compose for confirmation.",
    status: "working",
    category: "compose",
  },
  {
    id: "auto-speak",
    title: "Auto-speak toggle",
    description:
      "Optional: confirmed message is spoken automatically after 1.5 s. Off by default.",
    status: "working",
    category: "compose",
  },

  // ── VOICE ──────────────────────────────────────────────────────────────────
  {
    id: "browser-tts",
    title: "Browser speech synthesis (fallback TTS)",
    description:
      "Uses the browser's built-in speech engine when ElevenLabs is unavailable. Always available; no API key needed.",
    status: "working",
    category: "voice",
  },
  {
    id: "elevenlabs-tts",
    title: "ElevenLabs WebRTC Audio Relay",
    description:
      "High-quality voice synthesis streamed from ElevenLabs directly into the live WebRTC call audio track (browser TTS fallback when offline).",
    status: "working",
    category: "voice",
  },
  {
    id: "voice-settings",
    title: "Voice settings (preset, speed, pitch)",
    description:
      "5 preset voices, speed and pitch sliders, large accessible text, and custom quick phrases saved in localStorage.",
    status: "working",
    category: "voice",
  },
  {
    id: "multilingual",
    title: "Multilingual: English, Telugu, Hindi",
    description:
      "Full English, Telugu (తెలుగు), and Hindi (हिन्दी) support across IntentLock, ContextPulse, Picture-to-Voice, and Speech Synthesis.",
    status: "working",
    category: "voice",
  },
  {
    id: "picture-to-voice",
    title: "Picture-to-Voice (Zero Typing)",
    description:
      "Large 1-tap emergency, medical, and everyday emoji cards in English, Telugu, and Hindi for users who cannot type.",
    status: "working",
    category: "accessibility",
  },
  {
    id: "incoming-call-lift",
    title: "Incoming Call Lift & Role Picker",
    description:
      "Receiver phone rings and lets the user choose Text & Pictures, Speak & Listen, or Combined Mode.",
    status: "working",
    category: "call",
  },
  {
    id: "android-apk",
    title: "Two-Phone Android APK (Capacitor)",
    description:
      "One installable Android APK (VocaBridge-debug.apk) for both phones with native Android TTS/STT, hardware back-button handling, and 5-tab navigation.",
    status: "working",
    category: "call",
  },
  {
    id: "qr-camera-pairing",
    title: "Camera QR Pairing & Phonebook Contacts",
    description:
      "Scan QR codes with your phone camera (or enter a 6-character code) protected by 15-minute expiring session tokens.",
    status: "working",
    category: "call",
  },
  {
    id: "sign-to-text",
    title: "Sign to Text (On-Device Prototype)",
    description:
      "Uses MediaPipe 21-point hand landmarks locally on-device to recognize 8 basic everyday signs with review and confirmation before sending.",
    status: "in-dev",
    category: "accessibility",
  },
  {
    id: "guest-and-supabase",
    title: "Guest Mode + Optional Supabase Backend",
    description:
      "Works immediately in Guest/Local Mode without a server, or connects to Supabase Free Auth (Google/Email + RLS) for remote users.",
    status: "working",
    category: "privacy",
  },
  {
    id: "independent-languages",
    title: "Independent App, Caption & Speech Languages",
    description:
      "Set App Interface, Live Caption, and Speech Output languages independently across English, Telugu, and Hindi.",
    status: "working",
    category: "accessibility",
  },

  // ── ACCESSIBILITY ──────────────────────────────────────────────────────────
  {
    id: "emergency-button",
    title: "Emergency alert button",
    description:
      'Speaks "I cannot speak. This is an emergency. Please stay on the line." Does not contact emergency services.',
    status: "working",
    category: "accessibility",
  },
  {
    id: "latency-indicator",
    title: "Latency indicator and debug panel",
    description:
      "Shows typed-to-audio-started delay in ms and per-stage timings (LLM, TTS, network).",
    status: "working",
    category: "accessibility",
  },
  {
    id: "wcag-aa",
    title: "WCAG AA accessibility",
    description:
      "High-contrast colors, large touch targets, full keyboard navigation, screen-reader labels, reduced-motion support.",
    status: "working",
    category: "accessibility",
  },
  {
    id: "dark-light-mode",
    title: "Dark / light mode",
    description: "Follows system preference; toggle available in navbar.",
    status: "working",
    category: "accessibility",
  },

  // ── PRIVACY ────────────────────────────────────────────────────────────────
  {
    id: "no-recording",
    title: "No default call recording",
    description:
      "Audio and transcripts are not stored by default. Nothing is sent to a server unless explicitly triggered.",
    status: "working",
    category: "privacy",
  },
];

export interface FeatureGroup {
  id: string;
  title: string;
  subtitle: string;
  items: Array<{
    title: string;
    description: string;
  }>;
}

export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    id: "live-communication",
    title: "Live Communication",
    subtitle: "Real-time two-way calling across browsers and Android phones.",
    items: [
      {
        title: "Browser-to-browser calls",
        description: "Start a call and share a link — the other person joins in their browser without installing an app.",
      },
      {
        title: "Live captions of the callee",
        description: "Incoming speech is transcribed in real time so you can read and reply without missing a word.",
      },
      {
        title: "Callee privacy disclosure",
        description: "Displays a clear notice when connected so the other person knows an AI voice assistant is in use.",
      },
      {
        title: "Face-to-face Speaker Mode",
        description: "Speak aloud through your device speaker for in-person conversations without starting a remote call.",
      },
      {
        title: "WebRTC audio & data relay",
        description: "Streams synthesized speech directly into the call audio track alongside real-time caption messages.",
      },
      {
        title: "Incoming call lift & role picker",
        description: "Rings on incoming calls and lets the receiver pick Text & Pictures, Speak & Listen, or Combined Mode.",
      },
    ],
  },
  {
    id: "ai-assisted",
    title: "AI-Assisted Communication",
    subtitle: "Faster typing with strict meaning protection.",
    items: [
      {
        title: "IntentLock",
        description: "Protects negations, dates, times, and key actions so shorthand expansion never alters your intent.",
      },
      {
        title: "AI smart expand",
        description: "Optional Anthropic Claude expansion turns short fragments into natural sentences, with an offline fallback.",
      },
      {
        title: "Tone selector",
        description: "Switch between Neutral, Polite, Urgent, and Friendly tones before expanding a message.",
      },
      {
        title: "AI suggested replies",
        description: "Generates three relevant quick-reply options after each spoken utterance from the other person.",
      },
      {
        title: "ContextPulse",
        description: "Reads recent conversation context to keep suggested replies aligned with what was just asked.",
      },
      {
        title: "Editable confirmation",
        description: "Review and edit every expanded sentence first — nothing is spoken until you confirm.",
      },
    ],
  },
  {
    id: "voice-language",
    title: "Voice & Language",
    subtitle: "Multilingual speech input, output, and live caption translation.",
    items: [
      {
        title: "Native Android TTS & STT",
        description: "Uses Android's built-in speech recognition and text-to-speech engines inside the APK.",
      },
      {
        title: "Browser speech synthesis",
        description: "Built-in browser TTS fallback works out of the box with no API keys required.",
      },
      {
        title: "ElevenLabs audio relay",
        description: "Optional ElevenLabs voice synthesis routed into live WebRTC calls when configured.",
      },
      {
        title: "English, Telugu & Hindi",
        description: "Supports English, Telugu (తెలుగు), and Hindi (हिन्दी) across captions, Picture Board, and speech.",
      },
      {
        title: "Independent language settings",
        description: "Set App Interface, Live Caption, Reply Language, and Speech Output languages separately.",
      },
      {
        title: "Voice & speech controls",
        description: "Choose from 5 preset voices and adjust speech rate and pitch to match your preference.",
      },
    ],
  },
  {
    id: "personalized",
    title: "Personalized Communication",
    subtitle: "Adapt VocaBridge to how each person communicates best.",
    items: [
      {
        title: "Editable quick phrases",
        description: "One-tap preset phrases for frequent responses, fully customizable in Settings.",
      },
      {
        title: "Free-text compose panel",
        description: "Type any full sentence or short fragment and press Speak whenever you are ready.",
      },
      {
        title: "Picture Board",
        description: "Large 1-tap emergency, medical, and everyday picture cards with sentence-building support.",
      },
      {
        title: "Text & Pictures mode",
        description: "Focused interface for nonspeaking users who communicate via typing, cards, and live captions.",
      },
      {
        title: "Speak & Listen mode",
        description: "Streamlined view for speaking partners to talk naturally and hear synthesized replies.",
      },
      {
        title: "Combined mode & Auto-speak",
        description: "Use both speaking and typing together, with an optional 1.5s auto-speak toggle.",
      },
    ],
  },
  {
    id: "connectivity-privacy",
    title: "Connectivity & Privacy",
    subtitle: "Local-first operation with optional cloud backend support.",
    items: [
      {
        title: "Saved contacts & 1-Tap Invite",
        description: "Save frequent contacts with their VocaBridge code and share invites via WhatsApp or SMS.",
      },
      {
        title: "QR camera pairing",
        description: "Scan a QR code with your phone camera or enter a 6-character session code to connect.",
      },
      {
        title: "Guest / Local Mode",
        description: "Use core communication tools immediately on-device without creating an account.",
      },
      {
        title: "Supabase Backend Mode",
        description: "Optional Google OAuth and Email/Password login with cloud sync when Supabase is configured.",
      },
      {
        title: "Session token security",
        description: "Pairing links use 15-minute expiring tokens that rotate on disconnect to block unauthorized joins.",
      },
      {
        title: "No default call recording",
        description: "Call audio and transcripts are not recorded or stored on servers by default.",
      },
    ],
  },
  {
    id: "accessibility",
    title: "Accessibility",
    subtitle: "Designed for clarity, low effort, and independence.",
    items: [
      {
        title: "Sign-to-Text prototype",
        description: "On-device MediaPipe prototype supporting 8 basic hand signs with review before sending.",
      },
      {
        title: "Accessible text & display controls",
        description: "Large-text option, full-screen display card, high-contrast surfaces, and dark/light themes.",
      },
      {
        title: "No relay operator needed",
        description: "Communicate directly with the other person without a third-party human intermediary.",
      },
      {
        title: "Emergency alert button",
        description: "Quickly speaks an urgent message aloud locally or over a call (does not dial emergency services).",
      },
    ],
  },
];

// ── PRICING ───────────────────────────────────────────────────────────────────
// All numbers labeled "Proposed / illustrative — not yet validated."

export interface PricingTier {
  id: string;
  name: string;
  priceINR: string; // monthly, INR
  priceUSD: string; // monthly, USD (approx)
  description: string;
  highlights: string[];
  cta: string;
  accent: boolean;
}

export const PRICING_TIERS: PricingTier[] = [
  {
    id: "free",
    name: "Free",
    priceINR: "₹0",
    priceUSD: "$0",
    description: "Core typed-to-speech calling. Access is never paywalled.",
    highlights: [
      "Browser-to-browser calls (unlimited)",
      "Smart expand (AI) — up to 30 expansions/day",
      "Live captions (browser STT)",
      "English only",
      "Browser voice (fallback TTS)",
    ],
    cta: "Try the Prototype",
    accent: false,
  },
  {
    id: "plus",
    name: "Plus",
    priceINR: "₹299",
    priceUSD: "$4",
    description: "For power users who make calls daily.",
    highlights: [
      "Everything in Free",
      "Unlimited AI expansions",
      "ElevenLabs quality TTS",
      "Hindi & Telugu",
      "Personalized phrase bank",
      "30 min/mo real phone calls (when launched)",
    ],
    cta: "Coming soon",
    accent: true,
  },
  {
    id: "org",
    name: "Organization",
    priceINR: "₹4,999",
    priceUSD: "$60",
    description: "For hospitals, banks, NGOs, and support centers.",
    highlights: [
      "Everything in Plus",
      "Per-seat or per-minute API/SDK",
      "Priority support",
      "Institutional reporting",
      "Pilot onboarding assistance",
    ],
    cta: "Contact us",
    accent: false,
  },
];

// ── ROADMAP PHASES ─────────────────────────────────────────────────────────────

export interface RoadmapPhase {
  phase: string;
  title: string;
  goal: string;
  mustValidate: string[];
  status: FeatureStatus;
}

export const ROADMAP_PHASES: RoadmapPhase[] = [
  {
    phase: "Phase 0",
    title: "Prototype (Now)",
    goal: "Two browsers can hold a call; typed fragments are expanded, confirmed, and spoken.",
    mustValidate: [
      "End-to-end latency < 3 s (type → callee hears voice)",
      "LLM expansion quality for English",
      "Browser TTS intelligibility",
    ],
    status: "working",
  },
  {
    phase: "Phase 1",
    title: "Pilot",
    goal: "10 families / 2 partner clinics use VocaBridge for real calls over 30 days.",
    mustValidate: [
      "User retention and daily active use",
      "Callee acceptance rate (do callees stay on the call?)",
      "Accuracy for individual users' typing patterns",
    ],
    status: "in-dev",
  },
  {
    phase: "Phase 2",
    title: "Paid Launch",
    goal: "Plus tier live; first B2B API pilot; real phone-number calling for verified numbers.",
    mustValidate: [
      "Willingness to pay at ₹299/mo",
      "B2B procurement cycle length",
      "Telephony cost per minute at scale",
    ],
    status: "planned",
  },
];

// ── QUICK-PHRASE DEFAULTS ──────────────────────────────────────────────────────

export const DEFAULT_QUICK_PHRASES: string[] = [
  "Hello, I'm using a voice assistant — please give me a moment.",
  "Please repeat that.",
  "Yes.",
  "No.",
  "Please speak slowly.",
  "Thank you.",
  "Could you say that again?",
  "I understand.",
];

// ── LANGUAGES ──────────────────────────────────────────────────────────────────

export interface LanguageOption {
  code: string;
  label: string;
  status: FeatureStatus;
  bcp47: string; // for Web Speech API / TTS
}

export const LANGUAGES: LanguageOption[] = [
  { code: "en", label: "English",            status: "working", bcp47: "en-IN" },
  { code: "te", label: "తెలుగు (Telugu)",   status: "working", bcp47: "te-IN" },
  { code: "hi", label: "हिन्दी (Hindi)",     status: "working", bcp47: "hi-IN" },
];
