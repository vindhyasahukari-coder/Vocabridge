"use client";

import { useState } from "react";
import { Phone, MessageSquareText, Captions, Globe, Volume2, X, ArrowRight } from "lucide-react";
import { getUIStrings } from "@/lib/i18n";

interface Props {
  lang: string;
  onListen?: (text: string) => void;
  isCallActive?: boolean;
  onClose: () => void;
}

const STEPS = {
  en: [
    {
      title: "1. Find Contacts & Pair",
      body: "Tap Contacts or Calls at the bottom to share your QR code or enter a friend's code.",
      icon: "phone",
    },
    {
      title: "2. Start a Call",
      body: "Tap Start Call. You can talk across two phones over Wi-Fi or mobile data.",
      icon: "phone",
    },
    {
      title: "3. Type or Tap to Speak",
      body: "Type short words or tap Quick Phrases & Pictures. Review your sentence, then tap Speak.",
      icon: "speak",
    },
    {
      title: "4. Read Captions & Languages",
      body: "See the other person's words as large captions. Change English, Telugu, or Hindi anytime in Settings.",
      icon: "captions",
    },
  ],
  te: [
    {
      title: "1. కాంటాక్ట్స్ & జత చేయడం",
      body: "మీ QR కోడ్ చూపడానికి లేదా కోడ్ నమోదు చేయడానికి క్రింద ఉన్న కాంటాక్ట్స్ లేదా కాల్స్ నొక్కండి.",
      icon: "phone",
    },
    {
      title: "2. కాల్ ప్రారంభించండి",
      body: "కాల్ ప్రారంభించండి నొక్కండి. Wi-Fi లేదా మొబైల్ డేటా ద్వారా రెండు ఫోన్లలో మాట్లాడుకోవచ్చు.",
      icon: "phone",
    },
    {
      title: "3. టైప్ చేయండి లేదా నొక్కండి",
      body: "చిన్న పదాలు టైప్ చేయండి లేదా త్వరిత వాక్యాలు & చిత్రాలను నొక్కండి. తర్వాత మాట్లాడు నొక్కండి.",
      icon: "speak",
    },
    {
      title: "4. క్యాప్షన్లు & భాషలు",
      body: "అవతలి వారు మాట్లాడినది పెద్ద అక్షరాలలో చూడండి. సెట్టింగ్స్‌లో తెలుగు, English లేదా Hindi మార్చవచ్చు.",
      icon: "captions",
    },
  ],
  hi: [
    {
      title: "1. संपर्क और पेयरिंग",
      body: "अपना QR कोड दिखाने या कोड डालने के लिए नीचे संपर्क या कॉल्स पर टैप करें।",
      icon: "phone",
    },
    {
      title: "2. कॉल शुरू करें",
      body: "कॉल शुरू करें दबाएं। Wi-Fi या मोबाइल डेटा से दो फ़ोन आपस में बात कर सकते हैं।",
      icon: "phone",
    },
    {
      title: "3. लिखें या चुनें",
      body: "छोटे शब्द लिखें या त्वरित वाक्य और चित्र चुनें। फिर बोलें दबाएं।",
      icon: "speak",
    },
    {
      title: "4. कैप्शन और भाषाएं",
      body: "सामने वाले की बात बड़े अक्षरों में पढ़ें। सेटिंग्स में हिंदी, English या तेलुगु बदलें।",
      icon: "captions",
    },
  ],
};

export function WalkthroughModal({ lang, onListen, isCallActive = false, onClose }: Props) {
  const [stepIndex, setStepIndex] = useState(0);
  const t = getUIStrings(lang);
  const list = lang === "te" ? STEPS.te : lang === "hi" ? STEPS.hi : STEPS.en;
  const current = list[stepIndex];

  const Icon =
    current.icon === "phone"
      ? Phone
      : current.icon === "speak"
      ? MessageSquareText
      : current.icon === "captions"
      ? Captions
      : Globe;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="walkthrough-title"
    >
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#111215] border border-neutral-200 dark:border-neutral-800 p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
            {t.guideTitle} ({stepIndex + 1}/{list.length})
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 focus-ring"
            aria-label={t.skipGuide}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-col items-center text-center space-y-3 py-2">
          <div className="h-16 w-16 rounded-2xl bg-brand-50 dark:bg-brand-900/40 text-brand-600 dark:text-brand-400 flex items-center justify-center">
            <Icon className="h-8 w-8" aria-hidden="true" />
          </div>
          <h2 id="walkthrough-title" className="text-xl font-bold text-[#0b0b0c] dark:text-white">
            {current.title}
          </h2>
          <p className="text-base text-neutral-600 dark:text-neutral-300 leading-relaxed">
            {current.body}
          </p>
        </div>

        {onListen && !isCallActive && (
          <button
            type="button"
            onClick={() => onListen(`${current.title}. ${current.body}`)}
            className="w-full min-h-[48px] btn-secondary justify-center text-sm font-semibold"
          >
            <Volume2 className="h-4 w-4" aria-hidden="true" />
            {t.listen}
          </button>
        )}

        <div className="flex items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-xl text-sm font-semibold text-neutral-500 hover:text-[#0b0b0c] dark:hover:text-white focus-ring"
          >
            {t.skipGuide}
          </button>
          <button
            type="button"
            onClick={() => {
              if (stepIndex < list.length - 1) {
                setStepIndex((i) => i + 1);
              } else {
                onClose();
              }
            }}
            className="min-h-[48px] px-6 btn-primary text-sm font-semibold"
          >
            <span>{stepIndex < list.length - 1 ? t.next : t.done}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
