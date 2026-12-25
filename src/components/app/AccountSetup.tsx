"use client";

import { useState } from "react";
import { MessageSquareText, Mic, ArrowRight, ShieldCheck, User, Phone, Layers } from "lucide-react";
import type { CallRole } from "@/lib/usePeer";
import { getSupabaseClient } from "@/lib/supabase";

export type CommPreference = "text-first" | "speech-first" | "combined";

export interface UserProfile {
  name: string;
  email?: string;
  phone: string;
  role: CallRole;
  commPreference: CommPreference;
  lang: string;
}

interface Props {
  initialProfile: UserProfile | null;
  lang: string;
  onLangChange: (lang: string) => void;
  onComplete: (profile: UserProfile) => void;
}

export function AccountSetup({ initialProfile, lang, onLangChange, onComplete }: Props) {
  const [name, setName] = useState(initialProfile?.name ?? "");
  const [phone, setPhone] = useState(initialProfile?.phone ?? "");
  const [commPreference, setCommPreference] = useState<CommPreference>(
    initialProfile?.commPreference ?? "text-first"
  );
  const [error, setError] = useState<string | null>(null);

  const activeLang = (lang === "te" || lang === "hi" ? lang : "en") as "en" | "te" | "hi";

  const handleSubmit = async (pref: CommPreference) => {
    const chosenRole: CallRole = pref === "speech-first" ? "speaking" : "nonspeaking";
    const cleanName = name.trim() || (chosenRole === "nonspeaking" ? "AAC User" : "Caller");
    const digits = phone.replace(/\D/g, "");
    if (digits.length > 0 && digits.length < 7) {
      setError("Please enter a valid 10-digit phone number (or leave blank).");
      return;
    }
    const cleanPhone = digits.length > 10 ? digits.slice(-10) : digits;
    setError(null);
    setCommPreference(pref);

    // Sync profile to Supabase so phone-number calling & FCM push wake-up can find this user
    const sb = getSupabaseClient();
    if (sb) {
      try {
        const { data: sessionData } = await sb.auth.getSession();
        const userId = sessionData.session?.user?.id;
        if (userId) {
          await sb.from("profiles").upsert(
            {
              id: userId,
              display_name: cleanName,
              phone_number: cleanPhone || null,
              phone_discoverable: cleanPhone.length === 10,
              app_lang: activeLang,
              caption_lang: activeLang,
              speech_lang: activeLang,
              comm_preference: pref,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "id" }
          );
        }
      } catch {
        // Keep local onboarding working even if offline
      }
    }

    onComplete({
      name: cleanName,
      email: initialProfile?.email,
      phone: cleanPhone,
      role: chosenRole,
      commPreference: pref,
      lang: activeLang,
    });
  };

  return (
    <div className="flex-1 flex items-center justify-center p-4 sm:p-6 android-canvas">
      <div className="w-full max-w-md space-y-5">
        {/* 1-Tap Language Picker */}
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
              className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold transition-colors focus-ring ${
                activeLang === l.code
                  ? "bg-teal-700 text-white dark:bg-teal-600"
                  : "bg-white dark:bg-[#16181C] border border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300"
              }`}
              aria-pressed={activeLang === l.code}
            >
              {l.label}
            </button>
          ))}
        </div>

        <div className="space-y-1">
          <h1 className="text-xl font-bold tracking-tight text-[#111315] dark:text-white">
            Set up your profile
          </h1>
          <p className="text-sm text-neutral-500 dark:text-neutral-400">
            {activeLang === "te"
              ? "మీ పేరు నమోదు చేసి మీరు ఎలా మాట్లాడాలనుకుంటున్నారో ఎంచుకోండి."
              : activeLang === "hi"
              ? "अपना नाम दर्ज करें और अपनी संवाद विधि चुनें।"
              : "Enter your name and choose how you prefer to communicate."}
          </p>
        </div>

        {/* Name & Phone fields */}
        <div className="android-group p-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1.5">
              {activeLang === "te" ? "మీ పేరు" : activeLang === "hi" ? "आपका नाम" : "Your Name"}
            </label>
            <div className="relative">
              <User className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={activeLang === "te" ? "ఉదా: కిరణ్" : activeLang === "hi" ? "उदा: किरण" : "e.g. Kiran"}
                className="input pl-10 text-sm py-3"
                aria-label="Your Name"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-600 dark:text-neutral-300 mb-1.5">
              {activeLang === "te" ? "మీ ఫోన్ నంబర్ (Contacts ద్వారా కాల్ కోసం)" : activeLang === "hi" ? "आपका फ़ोन नंबर (Contacts कॉल के लिए)" : "Your Phone Number (for Contact Calling)"}
            </label>
            <div className="relative">
              <Phone className="h-4 w-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="input pl-10 text-sm py-3 font-mono"
                aria-label="Your Phone Number"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>
          )}
        </div>

        {/* Clean Android list-group for Communication Preference */}
        <div className="space-y-2">
          <p className="android-section-label">How do you prefer to communicate?</p>
          <div className="android-group">
            <button
              type="button"
              onClick={() => handleSubmit("text-first")}
              className="android-row min-h-[68px]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400">
                  <MessageSquareText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#111315] dark:text-white">
                    {activeLang === "te" ? "టైప్ & చిత్రాలు" : activeLang === "hi" ? "लिखना और चित्र" : "Text & Pictures"}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Type messages, tap phrases, or use signs.
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleSubmit("speech-first")}
              className="android-row min-h-[68px]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-[#111315] dark:text-neutral-200">
                  <Mic className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#111315] dark:text-white">
                    {activeLang === "te" ? "మాట్లాడండి & వినండి" : activeLang === "hi" ? "बोलें और सुनें" : "Speak & Listen"}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Speak naturally and hear the other person.
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => handleSubmit("combined")}
              className="android-row min-h-[68px]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-neutral-100 dark:bg-neutral-800 text-[#111315] dark:text-neutral-200">
                  <Layers className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#111315] dark:text-white">
                    {activeLang === "te" ? "రెండూ (మాట + టైప్)" : activeLang === "hi" ? "दोनों (बोलना + टाइप)" : "Both Speech & Text"}
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400">
                    Switch freely between typing and speaking.
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-neutral-400 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>

        <p className="text-center text-xs text-neutral-400 flex items-center justify-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
          Saved on your phone. Works over Wi-Fi or mobile data.
        </p>
      </div>
    </div>
  );
}
