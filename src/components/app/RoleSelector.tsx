"use client";

import { MessageSquareText, Mic, ArrowRight, ShieldCheck } from "lucide-react";
import type { CallRole } from "@/lib/usePeer";

interface Props {
  lang: string;
  onLangChange: (lang: string) => void;
  onSelectRole: (role: CallRole) => void;
}

const COPY = {
  en: {
    eyebrow: "Choose Language & Role",
    subtitle: "Every conversation deserves a voice.",
    hint: "Tap one box below to start.",
    aacBadge: "For Non-Speaking User",
    aacTitle: "Tap Pictures or Type",
    aacDesc: "Cannot speak? Tap big pictures or type short words — VocaBridge speaks for you.",
    aacCta: "Start Speaking",
    partnerBadge: "For Speaking Partner",
    partnerTitle: "Speak & Listen",
    partnerDesc: "Speak naturally into your phone and hear the other person's voice clearly.",
    partnerCta: "Open Call",
    footer: "Private peer-to-peer audio. Nothing is recorded.",
  },
  te: {
    eyebrow: "భాష మరియు విధానం ఎంచుకోండి",
    subtitle: "ప్రతి మాటకూ ఒక గొంతు ఉండాలి.",
    hint: "ప్రారంభించడానికి క్రింది ఒక బాక్స్ నొక్కండి.",
    aacBadge: "మాట్లాడలేని వారి కోసం",
    aacTitle: "బొమ్మలు నొక్కండి లేదా టైప్ చేయండి",
    aacDesc: "మాట్లాడలేకపోతే పెద్ద బొమ్మలు నొక్కండి — VocaBridge మీ తరపున మాట్లాడుతుంది.",
    aacCta: "ప్రారంభించండి",
    partnerBadge: "మాట్లాడగలిగే వారి కోసం",
    partnerTitle: "మాట్లాడండి & వినండి",
    partnerDesc: "సహజంగా మాట్లాడండి, అవతలి వారి వాయిస్ స్పష్టంగా వినండి.",
    partnerCta: "కాల్ తెరవండి",
    footer: "ప్రైవేట్ కాల్. ఆడియో రికార్డ్ చేయబడదు.",
  },
  hi: {
    eyebrow: "भाषा और मोड चुनें",
    subtitle: "हर बातचीत को आवाज़ मिलनी चाहिए।",
    hint: "शुरू करने के लिए नीचे एक बॉक्स दबाएँ।",
    aacBadge: "जो बोल नहीं सकते",
    aacTitle: "चित्र दबाएँ या टाइप करें",
    aacDesc: "बोलने में कठिनाई हो तो बड़े चित्र दबाएँ — VocaBridge आपकी तरफ़ से बोलेगा।",
    aacCta: "शुरू करें",
    partnerBadge: "जो बोल सकते हैं",
    partnerTitle: "बोलें और सुनें",
    partnerDesc: "सामान्य रूप से बोलें और दूसरे व्यक्ति की आवाज़ साफ सुनें।",
    partnerCta: "कॉल खोलें",
    footer: "प्राइवेट कॉल। कोई ऑडियो रिकॉर्ड नहीं होता।",
  },
} as const;

export function RoleSelector({ lang, onLangChange, onSelectRole }: Props) {
  const activeLang = (lang === "te" || lang === "hi" ? lang : "en") as "en" | "te" | "hi";
  const t = COPY[activeLang];

  return (
    <div className="flex-1 flex items-center justify-center p-5 bg-white dark:bg-[#0b0b0c]">
      <div className="w-full max-w-2xl space-y-7">
        {/* Instant 1-tap Language Switcher */}
        <div className="flex justify-center gap-2" role="group" aria-label="Select language">
          {[
            { code: "en", label: "English" },
            { code: "te", label: "తెలుగు" },
            { code: "hi", label: "हिन्दी" },
          ].map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => onLangChange(l.code)}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-colors focus-ring ${
                activeLang === l.code
                  ? "bg-[#0b0b0c] text-white dark:bg-white dark:text-[#0b0b0c] shadow-sm"
                  : "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200"
              }`}
              aria-pressed={activeLang === l.code}
            >
              {l.label}
            </button>
          ))}
        </div>

        <div className="text-center space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-widest text-neutral-400">
            {t.eyebrow}
          </p>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-[-0.03em] text-[#0b0b0c] dark:text-white">
            VocaBridge
          </h1>
          <p className="text-base sm:text-lg text-neutral-600 dark:text-neutral-400 font-serif italic">
            &ldquo;{t.subtitle}&rdquo;
          </p>
          <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400">
            {t.hint}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Mode A: AAC / Non-Speaking */}
          <button
            onClick={() => onSelectRole("nonspeaking")}
            className="card-interactive p-6 text-left flex flex-col justify-between gap-5 min-h-[210px] border-2 border-brand-500/40 hover:border-[#0b0b0c] dark:hover:border-white focus-ring"
            aria-label={t.aacTitle}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0b0b0c] dark:bg-white text-white dark:text-[#0b0b0c] shrink-0">
                <MessageSquareText className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-brand-50 dark:bg-brand-900/50 text-brand-700 dark:text-brand-300">
                {t.aacBadge}
              </span>
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-[#0b0b0c] dark:text-white">
                {t.aacTitle}
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {t.aacDesc}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b0b0c] dark:text-white">
              {t.aacCta} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>

          {/* Mode B: Speaking Partner */}
          <button
            onClick={() => onSelectRole("speaking")}
            className="card-interactive p-6 text-left flex flex-col justify-between gap-5 min-h-[210px] border-2 hover:border-[#0b0b0c] dark:hover:border-white focus-ring"
            aria-label={t.partnerTitle}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 dark:bg-neutral-800 text-[#0b0b0c] dark:text-white shrink-0">
                <Mic className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300">
                {t.partnerBadge}
              </span>
            </div>
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-[#0b0b0c] dark:text-white">
                {t.partnerTitle}
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
                {t.partnerDesc}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0b0b0c] dark:text-white">
              {t.partnerCta} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>
        </div>

        <p className="text-center text-xs text-neutral-400 flex items-center justify-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          {t.footer}
        </p>
      </div>
    </div>
  );
}
