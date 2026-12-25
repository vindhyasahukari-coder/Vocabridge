"use client";

import { useState } from "react";
import { Volume2, RotateCcw, Trash2 } from "lucide-react";

interface TapCard {
  id: string;
  emoji: string;
  urgent?: boolean;
  en: { title: string; speak: string };
  te: { title: string; speak: string };
  hi: { title: string; speak: string };
}

const EMERGENCY_CARDS: TapCard[] = [
  {
    id: "sos",
    emoji: "🆘",
    urgent: true,
    en: { title: "Emergency Help", speak: "This is an emergency. I cannot speak. Please help me right now." },
    te: { title: "అత్యవసర సహాయం", speak: "ఇది అత్యవసర పరిస్థితి. నేను మాట్లాడలేను. దయచేసి వెంటనే సహాయం చేయండి." },
    hi: { title: "आपातकालीन मदद", speak: "यह आपात स्थिति है। मैं बोल नहीं सकता। कृपया तुरंत मदद करें।" },
  },
  {
    id: "breathing",
    emoji: "😮‍💨",
    urgent: true,
    en: { title: "Breathing Trouble", speak: "I am having trouble breathing. Please get medical help." },
    te: { title: "శ్వాస తీసుకోవడం కష్టం", speak: "నాకు శ్వాస తీసుకోవడం కష్టంగా ఉంది. దయచేసి డాక్టర్‌ని పిలవండి." },
    hi: { title: "साँस लेने में तकलीफ़", speak: "मुझे साँस लेने में तकलीफ़ हो रही है। कृपया डॉक्टर को बुलाएं।" },
  },
  {
    id: "chest-pain",
    emoji: "❤️‍🩹",
    urgent: true,
    en: { title: "Chest / Severe Pain", speak: "I have severe chest pain. Please call a doctor immediately." },
    te: { title: "ఛాతీ / తీవ్ర నొప్పి", speak: "నాకు తీవ్రమైన నొప్పిగా ఉంది. దయచేసి వెంటనే డాక్టర్‌ను పిలవండి." },
    hi: { title: "सीने में / तेज़ दर्द", speak: "मुझे बहुत तेज़ दर्द हो रहा है। कृपया तुरंत डॉक्टर को बुलाएं।" },
  },
  {
    id: "medicine",
    emoji: "💊",
    urgent: true,
    en: { title: "Need Medicine", speak: "I need my medicine right now." },
    te: { title: "మందులు కావాలి", speak: "నాకు ఇప్పుడు నా మందులు కావాలి." },
    hi: { title: "दवाई चाहिए", speak: "मुझे अभी मेरी दवाई चाहिए।" },
  },
  {
    id: "hospital",
    emoji: "🏥",
    urgent: true,
    en: { title: "Doctor / Hospital", speak: "Please take me to the hospital or call a doctor." },
    te: { title: "డాక్టర్ / ఆసుపత్రి", speak: "దయచేసి నన్ను ఆసుపత్రికి తీసుకెళ్ళండి లేదా డాక్టర్‌కు ఫోన్ చేయండి." },
    hi: { title: "डॉक्टर / अस्पताल", speak: "कृपया मुझे अस्पताल ले चलें या डॉक्टर को फोन करें।" },
  },
  {
    id: "family",
    emoji: "📞",
    urgent: true,
    en: { title: "Call Family", speak: "Please call my family member immediately." },
    te: { title: "కుటుంబానికి ఫోన్", speak: "దయచేసి మా కుటుంబ సభ్యులకు వెంటనే ఫోన్ చేయండి." },
    hi: { title: "परिवार को कॉल", speak: "कृपया मेरे परिवार के सदस्य को तुरंत फोन करें।" },
  },
];

const EVERYDAY_CARDS: TapCard[] = [
  {
    id: "water",
    emoji: "💧",
    en: { title: "Water", speak: "I need a glass of water, please." },
    te: { title: "నీళ్ళు", speak: "దయచేసి నాకు కొంచెం నీళ్ళు ఇవ్వండి." },
    hi: { title: "पानी", speak: "कृपया मुझे थोड़ा पानी दीजिए।" },
  },
  {
    id: "food",
    emoji: "🍽️",
    en: { title: "Food", speak: "I am hungry. Could I have something to eat?" },
    te: { title: "భోజనం", speak: "నాకు ఆకలిగా ఉంది. ఏదైనా తినడానికి ఇస్తారా?" },
    hi: { title: "खाना", speak: "मुझे भूख लगी है। क्या खाने के लिए कुछ मिलेगा?" },
  },
  {
    id: "restroom",
    emoji: "🚻",
    en: { title: "Restroom", speak: "Where is the restroom?" },
    te: { title: "బాత్రూమ్", speak: "బాత్రూమ్ ఎక్కడ ఉంది?" },
    hi: { title: "बाथरूम", speak: "बाथरूम कहाँ है?" },
  },
  {
    id: "yes",
    emoji: "👍",
    en: { title: "Yes", speak: "Yes, that works for me." },
    te: { title: "అవును", speak: "అవును, నాకు సరే." },
    hi: { title: "हाँ", speak: "जी हाँ, ठीक है।" },
  },
  {
    id: "no",
    emoji: "👎",
    en: { title: "No", speak: "No, thank you." },
    te: { title: "కాదు", speak: "కాదు, ధన్యవాదాలు." },
    hi: { title: "नहीं", speak: "नहीं, धन्यवाद।" },
  },
  {
    id: "thanks",
    emoji: "🙏",
    en: { title: "Thank You", speak: "Thank you very much." },
    te: { title: "ధన్యవాదాలు", speak: "చాలా ధన్యవాదాలు." },
    hi: { title: "धन्यवाद", speak: "बहुत-बहुत धन्यवाद।" },
  },
];

interface Props {
  lang: string;
  isSpeaking: boolean;
  onSpeakCard: (text: string) => void;
}

export function VisualTapBoard({ lang, isSpeaking, onSpeakCard }: Props) {
  const activeLang = (lang === "te" || lang === "hi" ? lang : "en") as "en" | "te" | "hi";
  const [category, setCategory] = useState<"all" | "emergency" | "everyday">("all");
  const [buildMode, setBuildMode] = useState(false);
  const [sentenceParts, setSentenceParts] = useState<string[]>([]);

  const handleCardPress = (speakText: string) => {
    if (buildMode) {
      setSentenceParts((prev) => [...prev, speakText]);
    } else {
      onSpeakCard(speakText);
    }
  };

  const renderGrid = (cards: TapCard[]) => (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
      {cards.map((card) => {
        const item = card[activeLang];
        return (
          <button
            key={card.id}
            type="button"
            disabled={isSpeaking && !buildMode}
            onClick={() => handleCardPress(item.speak)}
            className={`rounded-xl border p-3 flex flex-col items-center justify-center text-center gap-1.5 min-h-[96px] active:scale-[0.98] disabled:opacity-60 focus-ring transition-colors ${
              card.urgent
                ? "border-red-200 dark:border-red-900/70 bg-red-50/40 dark:bg-red-950/20 hover:border-red-500"
                : "border-[#E5E7EB] dark:border-neutral-800 bg-white dark:bg-[#14171C] hover:border-[#0B1D30] dark:hover:border-teal-500"
            }`}
            aria-label={`${item.title}: ${item.speak}`}
          >
            <span className="text-2xl leading-none" aria-hidden="true">
              {card.emoji}
            </span>
            <span className="text-xs font-bold text-[#0B1D30] dark:text-white leading-tight">
              {item.title}
            </span>
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                card.urgent ? "text-red-600 dark:text-red-400" : "text-neutral-500 dark:text-neutral-400"
              }`}
            >
              <Volume2 className="h-3 w-3" aria-hidden="true" />
              {buildMode ? "Add" : "Speak"}
            </span>
          </button>
        );
      })}
    </div>
  );

  const combinedSentence = sentenceParts.join(" ");

  return (
    <div className="space-y-4" aria-label="Picture Board — tap any picture to speak or build a sentence">
      {/* Category & Build-Sentence Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-lg border border-[#E5E7EB] dark:border-neutral-800 bg-white dark:bg-[#14171C] p-0.5" role="tablist" aria-label="Picture board categories">
          {(
            [
              { id: "all", label: "All" },
              { id: "emergency", label: "Emergency" },
              { id: "everyday", label: "Everyday" },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={category === c.id}
              onClick={() => setCategory(c.id)}
              className={`min-h-[36px] px-3 rounded-md text-xs font-semibold transition-colors ${
                category === c.id
                  ? "bg-[#0B1D30] text-white dark:bg-teal-600"
                  : "text-neutral-600 dark:text-neutral-400"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setBuildMode((v) => !v)}
          aria-pressed={buildMode}
          className={`min-h-[36px] px-3 rounded-lg border text-xs font-semibold transition-colors ${
            buildMode
              ? "border-[#0B1D30] bg-[#0B1D30] text-white dark:border-teal-500 dark:bg-teal-600"
              : "border-[#E5E7EB] dark:border-neutral-800 bg-white dark:bg-[#14171C] text-neutral-700 dark:text-neutral-300"
          }`}
        >
          {buildMode ? "Sentence Mode: On" : "Build Sentence"}
        </button>
      </div>

      {/* Avaz-style Sentence Strip when Build Sentence is enabled */}
      {buildMode && (
        <div className="rounded-xl border border-[#E5E7EB] dark:border-neutral-800 bg-neutral-50 dark:bg-[#14171C] p-3 space-y-2.5">
          <p className="text-sm font-medium text-[#0B1D30] dark:text-white min-h-[24px]">
            {combinedSentence || <span className="text-neutral-400 italic">Tap pictures below to build a sentence…</span>}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!combinedSentence || isSpeaking}
              onClick={() => {
                onSpeakCard(combinedSentence);
                setSentenceParts([]);
              }}
              className="flex-1 min-h-[42px] android-btn-primary text-xs"
            >
              <Volume2 className="h-4 w-4" aria-hidden="true" />
              Speak Sentence
            </button>
            <button
              type="button"
              disabled={sentenceParts.length === 0}
              onClick={() => setSentenceParts((p) => p.slice(0, -1))}
              className="min-h-[42px] px-3 rounded-xl border border-[#E5E7EB] dark:border-neutral-700 text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40"
              aria-label="Undo last picture"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Undo
            </button>
            <button
              type="button"
              disabled={sentenceParts.length === 0}
              onClick={() => setSentenceParts([])}
              className="min-h-[42px] px-3 rounded-xl border border-[#E5E7EB] dark:border-neutral-700 text-xs font-semibold text-red-600 inline-flex items-center gap-1 disabled:opacity-40"
              aria-label="Clear sentence"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear
            </button>
          </div>
        </div>
      )}

      {(category === "all" || category === "emergency") && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
            Emergency &amp; Medical
          </p>
          {renderGrid(EMERGENCY_CARDS)}
        </div>
      )}

      {(category === "all" || category === "everyday") && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">
            Everyday Needs
          </p>
          {renderGrid(EVERYDAY_CARDS)}
        </div>
      )}
    </div>
  );
}
