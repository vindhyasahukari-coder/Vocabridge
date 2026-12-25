"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Save, RotateCcw, Volume2, Plus, Trash2, ArrowLeft, HelpCircle, LogOut } from "lucide-react";
import { DEFAULT_QUICK_PHRASES, LANGUAGES } from "@/lib/content";
import { useTTS } from "@/lib/useTTS";
import { getUIStrings } from "@/lib/i18n";
import { getSupabaseClient } from "@/lib/supabase";
import { useTheme, type ThemePreference } from "@/components/ThemeProvider";

const PRESET_VOICES = [
  { id: "Rachel",  label: { en: "Rachel (English, warm)", te: "రాచెల్ (English, మృదువుగా)", hi: "राचेल (English, मधुर)" } },
  { id: "Adam",    label: { en: "Adam (English, clear)", te: "ఆడమ్ (English, స్పష్టంగా)", hi: "एडम (English, साफ़)" } },
  { id: "Bella",   label: { en: "Bella (English, soft)", te: "బెల్లా (English, నెమ్మదిగా)", hi: "बेला (English, कोमल)" } },
  { id: "Josh",    label: { en: "Josh (English, deep)", te: "జోష్ (English, లోతుగా)", hi: "जोश (English, गहरी)" } },
  { id: "Elli",    label: { en: "Elli (English, bright)", te: "ఎల్లీ (English, ఉత్సాహంగా)", hi: "एली (English, उज्ज्वल)" } },
];

const SETTINGS_I18N = {
  en: {
    voicePreset: "Voice preset",
    testVoice: "Test Voice",
    stopPreview: "Stop Preview",
    voiceHint: "Uses ElevenLabs when configured; otherwise uses your device's built-in speech synthesis.",
    testPhrase: "Hello! This is how my voice sounds on VocaBridge.",
    speedPitchDisplay: "Speed, pitch & display",
    speed: "Speed",
    pitch: "Pitch",
    largeText: "Large accessible text",
    largeTextDesc: "Increases caption and compose text size in Call Studio.",
    multilingualTitle: "Multilingual Preferences (English, Telugu, Hindi)",
    multilingualDesc: "Set your interface, live captioning, and synthesized speech languages independently.",
    appLanguage: "App Language",
    captionLanguage: "Caption Language",
    speechLanguage: "Speech Output Language",
    engineAvailability: "Device Speech Engine Availability",
    ready: "Ready",
    deviceVoice: "Device voice",
    quickPhrasesTitle: "Quick phrases (customizable)",
    newPhrasePlaceholder: "Add a custom quick phrase…",
    add: "Add",
    appearanceTitle: "Appearance (Theme)",
    appearanceDesc: "Light is the default. Switching themes keeps your current session and settings.",
    light: "Light",
    dark: "Dark",
    system: "System Default",
    accountTitle: "Account & Guest Mode",
    accountDesc: "Returning to the Welcome screen keeps your local profile, quick phrases, and saved contacts on this phone.",
    signOutGuest: "Sign Out as Guest",
    signOut: "Sign Out",
    savedLocally: "Saved locally on this device.",
    resetDefaults: "Reset defaults",
    saveSettings: "Save settings",
    saved: "Saved!",
  },
  te: {
    voicePreset: "వాయిస్ ఎంపిక",
    testVoice: "వాయిస్ వినండి",
    stopPreview: "ఆపు",
    voiceHint: "ElevenLabs అందుబాటులో ఉన్నప్పుడు దాన్ని వాడుతుంది; లేకపోతే మీ ఫోన్ అంతర్నిర్మిత వాయిస్‌ని వాడుతుంది.",
    testPhrase: "నమస్కారం! VocaBridge లో నా స్వరం ఇలా వినిపిస్తుంది.",
    speedPitchDisplay: "వేగం, పిచ్ & డిస్‌ప్లే",
    speed: "వేగం",
    pitch: "పిచ్",
    largeText: "పెద్ద అక్షరాలు",
    largeTextDesc: "కాల్ స్టూడియోలో క్యాప్షన్లు మరియు టెక్స్ట్ పరిమాణాన్ని పెంచుతుంది.",
    multilingualTitle: "భాషా సెట్టింగ్స్ (తెలుగు, English, हिन्दी)",
    multilingualDesc: "యాప్ భాష, లైవ్ క్యాప్షన్ భాష మరియు మాట్లాడే భాషను విడివిడిగా ఎంచుకోండి.",
    appLanguage: "యాప్ భాష",
    captionLanguage: "క్యాప్షన్ భాష",
    speechLanguage: "మాట్లాడే భాష (వాయిస్)",
    engineAvailability: "ఫోన్ వాయిస్ ఇంజిన్ స్థితి",
    ready: "సిద్ధంగా ఉంది",
    deviceVoice: "ఫోన్ వాయిస్",
    quickPhrasesTitle: "త్వరిత వాక్యాలు (మార్చుకోవచ్చు)",
    newPhrasePlaceholder: "కొత్త త్వరిత వాక్యాన్ని జోడించండి…",
    add: "జోడించు",
    appearanceTitle: "రూపం (థీమ్)",
    appearanceDesc: "లైట్ థీమ్ డిఫాల్ట్. థీమ్ మార్చినా మీ సెట్టింగ్స్ అలాగే ఉంటాయి.",
    light: "లైట్",
    dark: "డార్క్",
    system: "సిస్టమ్ డిఫాల్ట్",
    accountTitle: "ఖాతా & గెస్ట్ మోడ్",
    accountDesc: "వెల్‌కమ్ స్క్రీన్‌కు వెళ్లినా మీ ప్రొఫైల్, త్వరిత వాక్యాలు మరియు కాంటాక్ట్స్ ఈ ఫోన్‌లోనే భద్రంగా ఉంటాయి.",
    signOutGuest: "గెస్ట్‌గా సైన్ అవుట్ చేయండి",
    signOut: "సైన్ అవుట్",
    savedLocally: "ఈ ఫోన్‌లో భద్రపరచబడింది.",
    resetDefaults: "డిఫాల్ట్‌కి మార్చు",
    saveSettings: "సెట్టింగ్స్ సేవ్ చేయి",
    saved: "సేవ్ అయింది!",
  },
  hi: {
    voicePreset: "आवाज़ का विकल्प",
    testVoice: "आवाज़ सुनें",
    stopPreview: "रोकें",
    voiceHint: "कॉन्फ़िगर होने पर ElevenLabs उपयोग होता है; वरना आपके फ़ोन की बिल्ट-इन आवाज़ चलती है।",
    testPhrase: "नमस्ते! VocaBridge पर मेरी आवाज़ ऐसी सुनाई देती है।",
    speedPitchDisplay: "गति, पिच और डिस्प्ले",
    speed: "गति",
    pitch: "पिच",
    largeText: "बड़े अक्षर",
    largeTextDesc: "कॉल स्टूडियो में कैप्शन और लिखने के अक्षरों का आकार बढ़ाता है।",
    multilingualTitle: "भाषा सेटिंग्स (हिन्दी, English, తెలుగు)",
    multilingualDesc: "ऐप भाषा, लाइव कैप्शन भाषा और बोलने की भाषा अलग-अलग चुनें।",
    appLanguage: "ऐप भाषा",
    captionLanguage: "कैप्शन भाषा",
    speechLanguage: "बोलने की भाषा (आवाज़)",
    engineAvailability: "फ़ोन स्पीच इंजन स्थिति",
    ready: "तैयार",
    deviceVoice: "फ़ोन आवाज़",
    quickPhrasesTitle: "त्वरित वाक्य (संपादित करें)",
    newPhrasePlaceholder: "नया त्वरित वाक्य जोड़ें…",
    add: "जोड़ें",
    appearanceTitle: "दिखावट (थीम)",
    appearanceDesc: "लाइट थीम डिफ़ॉल्ट है। थीम बदलने पर आपकी सेटिंग्स सुरक्षित रहती हैं।",
    light: "लाइट",
    dark: "डार्क",
    system: "सिस्टम डिफ़ॉल्ट",
    accountTitle: "अकाउंट और गेस्ट मोड",
    accountDesc: "वेलकम स्क्रीन पर लौटने पर भी आपकी प्रोफ़ाइल, त्वरित वाक्य और संपर्क इस फ़ोन पर सुरक्षित रहेंगे।",
    signOutGuest: "गेस्ट के रूप में साइन आउट करें",
    signOut: "साइन आउट",
    savedLocally: "इस डिवाइस पर स्थानीय रूप से सहेजा गया।",
    resetDefaults: "डिफ़ॉल्ट रीसेट करें",
    saveSettings: "सेटिंग्स सहेजें",
    saved: "सहेजा गया!",
  },
} as const;

export interface AppSettings {
  voiceId: string;
  rate: number;
  pitch: number;
  quickPhrases: string[];
  lang: string;
  appLang: string;
  captionLang: string;
  speechLang: string;
  largeText: boolean;
}

const DEFAULTS: AppSettings = {
  voiceId: "Rachel",
  rate: 1,
  pitch: 1,
  quickPhrases: DEFAULT_QUICK_PHRASES,
  lang: "en",
  appLang: "en",
  captionLang: "en",
  speechLang: "en",
  largeText: false,
};

function loadSettings(): AppSettings {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = localStorage.getItem("vb-settings");
    if (!raw) return DEFAULTS;
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return DEFAULTS;
  }
}

export default function SettingsPage() {
  const router = useRouter();
  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [saved, setSaved] = useState(false);
  const [isGuest] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return (
        sessionStorage.getItem("vb-auth-guest") === "true" ||
        localStorage.getItem("vb-auth-guest") === "true"
      );
    } catch {
      return false;
    }
  });
  const [newPhrase, setNewPhrase] = useState("");
  const { speak, stop, isSpeaking, isLanguageAvailable } = useTTS(settings.voiceId, settings.rate, settings.pitch);
  const { preference: themePreference, setPreference: setThemePreference } = useTheme();
  const locale = (settings.appLang === "te" || settings.appLang === "hi" ? settings.appLang : "en") as "en" | "te" | "hi";
  const st = SETTINGS_I18N[locale];
  const t = getUIStrings(settings.appLang);

  const goBack = useCallback(() => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/app");
    }
  }, [router]);

  useEffect(() => {
    const win = window as unknown as { __vbOnAndroidBack?: () => string };
    win.__vbOnAndroidBack = () => {
      goBack();
      return "handled";
    };
    return () => {
      win.__vbOnAndroidBack = undefined;
    };
  }, [goBack]);

  const handleReturnToWelcome = async () => {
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
    router.push("/app");
  };

  const save = () => {
    localStorage.setItem("vb-settings", JSON.stringify(settings));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const reset = () => {
    setSettings(DEFAULTS);
    localStorage.setItem("vb-settings", JSON.stringify(DEFAULTS));
  };

  const updatePhrase = (i: number, value: string) => {
    setSettings((prev) => {
      const phrases = [...prev.quickPhrases];
      phrases[i] = value;
      return { ...prev, quickPhrases: phrases };
    });
  };

  const addPhrase = () => {
    const trimmed = newPhrase.trim();
    if (!trimmed) return;
    setSettings((prev) => ({
      ...prev,
      quickPhrases: [...prev.quickPhrases, trimmed],
    }));
    setNewPhrase("");
  };

  const removePhrase = (i: number) => {
    setSettings((prev) => ({
      ...prev,
      quickPhrases: prev.quickPhrases.filter((_, idx) => idx !== i),
    }));
  };

  const bcp47 = LANGUAGES.find((l) => l.code === settings.speechLang)?.bcp47 ?? "en-IN";

  return (
    <div className="min-h-dvh android-canvas pb-10">
      {/* Native-style 56px top-left Back header */}
      <header className="sticky top-0 z-30 android-bar px-2">
        <div className="max-w-xl mx-auto h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={goBack}
            className="min-h-[48px] px-2.5 inline-flex items-center gap-1.5 rounded-xl text-sm font-medium text-[#111315] dark:text-white active:bg-neutral-100 dark:active:bg-neutral-800 focus-ring"
            aria-label={t.back}
          >
            <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            <span>{t.back}</span>
          </button>
          <h1 className="text-[17px] font-semibold tracking-tight text-[#111315] dark:text-white">{t.settings}</h1>
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.removeItem("vb-walkthrough-done");
              } catch {
                // Ignore
              }
              router.push("/app");
            }}
            className="min-h-[48px] px-3 inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold text-teal-700 dark:text-teal-400 focus-ring"
            aria-label={t.showGuide}
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">{t.showGuide}</span>
          </button>
        </div>
      </header>

      <div className="max-w-xl mx-auto px-4 pt-5 space-y-5">

        {/* Voice preset */}
        <section className="card p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-brand-700 dark:text-brand-300 uppercase tracking-wider">
              {st.voicePreset}
            </h2>
            <button
              type="button"
              onClick={() => (isSpeaking ? stop() : speak(st.testPhrase, bcp47))}
              className="btn-secondary text-xs py-1.5 px-3"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              {isSpeaking ? st.stopPreview : st.testVoice}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {PRESET_VOICES.map((v) => (
              <label
                key={v.id}
                className={`rounded-xl border border-slate-200 dark:border-brand-800 p-3 flex items-center gap-3 cursor-pointer transition-colors ${
                  settings.voiceId === v.id
                    ? "ring-2 ring-brand-500 bg-brand-50 dark:bg-brand-900/40"
                    : "hover:bg-brand-50/40 dark:hover:bg-brand-900/20"
                }`}
              >
                <input
                  type="radio"
                  name="voice"
                  value={v.id}
                  checked={settings.voiceId === v.id}
                  onChange={() => setSettings((prev) => ({ ...prev, voiceId: v.id }))}
                  className="focus-ring accent-brand-500"
                />
                <span className="text-sm text-slate-800 dark:text-brand-100">{v.label[locale]}</span>
              </label>
            ))}
          </div>
          <p className="text-xs text-slate-400 mt-3">
            {st.voiceHint}
          </p>
        </section>

        {/* Speed, pitch & accessibility */}
        <section className="card p-6 space-y-5">
          <h2 className="text-sm font-bold text-brand-700 dark:text-brand-300 uppercase tracking-wider">
            {st.speedPitchDisplay}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <label className="flex justify-between text-xs mb-2 text-slate-600 dark:text-slate-400">
                <span className="font-medium">{st.speed}</span>
                <span className="font-mono font-semibold text-brand-700 dark:text-brand-300">{settings.rate.toFixed(1)}×</span>
              </label>
              <input
                type="range" min="0.5" max="2" step="0.1"
                value={settings.rate}
                onChange={(e) => setSettings((prev) => ({ ...prev, rate: parseFloat(e.target.value) }))}
                className="w-full accent-brand-500 focus-ring"
                aria-label={st.speed}
              />
            </div>
            <div>
              <label className="flex justify-between text-xs mb-2 text-slate-600 dark:text-slate-400">
                <span className="font-medium">{st.pitch}</span>
                <span className="font-mono font-semibold text-brand-700 dark:text-brand-300">{settings.pitch.toFixed(1)}</span>
              </label>
              <input
                type="range" min="0" max="2" step="0.1"
                value={settings.pitch}
                onChange={(e) => setSettings((prev) => ({ ...prev, pitch: parseFloat(e.target.value) }))}
                className="w-full accent-brand-500 focus-ring"
                aria-label={st.pitch}
              />
            </div>
          </div>

          <label className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-brand-800/70 cursor-pointer">
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-brand-100">{st.largeText}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{st.largeTextDesc}</p>
            </div>
            <input
              type="checkbox"
              checked={settings.largeText}
              onChange={(e) => setSettings((prev) => ({ ...prev, largeText: e.target.checked }))}
              className="h-5 w-5 accent-brand-500 rounded focus-ring"
            />
          </label>
        </section>

        {/* Independent Multilingual Controls */}
        <section className="card p-6 space-y-5">
          <div>
            <h2 className="text-sm font-bold text-brand-700 dark:text-brand-300 uppercase tracking-wider">
              {st.multilingualTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {st.multilingualDesc}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="app-lang" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {st.appLanguage}
              </label>
              <select
                id="app-lang"
                value={settings.appLang}
                onChange={(e) => setSettings((prev) => ({ ...prev, appLang: e.target.value, lang: e.target.value }))}
                className="input w-full text-sm py-2"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="caption-lang" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {st.captionLanguage}
              </label>
              <select
                id="caption-lang"
                value={settings.captionLang}
                onChange={(e) => setSettings((prev) => ({ ...prev, captionLang: e.target.value }))}
                className="input w-full text-sm py-2"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="speech-lang" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {st.speechLanguage}
              </label>
              <select
                id="speech-lang"
                value={settings.speechLang}
                onChange={(e) => setSettings((prev) => ({ ...prev, speechLang: e.target.value }))}
                className="input w-full text-sm py-2"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-brand-800/70">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
              {st.engineAvailability}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {LANGUAGES.map((l) => {
                const avail = isLanguageAvailable(l.bcp47);
                return (
                  <div
                    key={l.code}
                    className="rounded-xl border border-slate-200 dark:border-brand-800 p-2.5 flex items-center justify-between text-xs"
                  >
                    <span className="font-medium text-slate-800 dark:text-brand-100">{l.label}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        avail
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                          : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400"
                      }`}
                    >
                      {avail ? st.ready : st.deviceVoice}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Quick phrases */}
        <section className="card p-6 space-y-4">
          <h2 className="text-sm font-bold text-brand-700 dark:text-brand-300 uppercase tracking-wider">
            {st.quickPhrasesTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {settings.quickPhrases.map((phrase, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={phrase}
                  onChange={(e) => updatePhrase(i, e.target.value)}
                  className="input text-sm py-2 flex-1"
                  aria-label={`${st.quickPhrasesTitle} ${i + 1}`}
                />
                <button
                  type="button"
                  onClick={() => removePhrase(i)}
                  className="btn-ghost p-2 text-slate-400 hover:text-red-500"
                  aria-label={`Remove phrase ${i + 1}`}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-brand-800/70">
            <input
              type="text"
              value={newPhrase}
              onChange={(e) => setNewPhrase(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addPhrase()}
              placeholder={st.newPhrasePlaceholder}
              className="input text-sm py-2 flex-1"
              aria-label={st.newPhrasePlaceholder}
            />
            <button type="button" onClick={addPhrase} className="btn-secondary text-xs py-2 px-4">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {st.add}
            </button>
          </div>
        </section>

        {/* Appearance / Theme */}
        <section className="card p-6 space-y-3">
          <h2 className="text-sm font-bold text-brand-700 dark:text-brand-300 uppercase tracking-wider">
            {st.appearanceTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {st.appearanceDesc}
          </p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label={st.appearanceTitle}>
            {(
              [
                { id: "light", label: st.light },
                { id: "dark", label: st.dark },
                { id: "system", label: st.system },
              ] as Array<{ id: ThemePreference; label: string }>
            ).map((opt) => {
              const active = themePreference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setThemePreference(opt.id)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors focus-ring ${
                    active
                      ? "border-[#0B1D30] bg-[#0B1D30] text-white dark:border-teal-500 dark:bg-teal-600"
                      : "border-[#E5E7EB] dark:border-neutral-800 bg-white dark:bg-[#14171C] text-neutral-700 dark:text-neutral-300"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Account & Guest Mode */}
        <section className="card p-6 space-y-3">
          <h2 className="text-sm font-bold text-brand-700 dark:text-brand-300 uppercase tracking-wider">
            {st.accountTitle}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {st.accountDesc}
          </p>
          <button
            type="button"
            onClick={() => void handleReturnToWelcome()}
            className="w-full min-h-[48px] btn-secondary justify-center text-sm font-semibold text-red-600 dark:text-red-400 border-red-200 dark:border-red-900/60"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            {isGuest ? st.signOutGuest : st.signOut}
          </button>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <p className="text-xs text-slate-400">
            {st.savedLocally}
          </p>
          <div className="flex items-center gap-3">
            <button onClick={reset} className="btn-ghost">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {st.resetDefaults}
            </button>
            <button onClick={save} className="btn-primary">
              <Save className="h-4 w-4" aria-hidden="true" />
              {saved ? st.saved : st.saveSettings}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
