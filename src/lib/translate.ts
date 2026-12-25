/**
 * /lib/translate.ts
 * Lightweight multilingual caption translator (English <-> Telugu <-> Hindi).
 *
 * - Instant built-in dictionary for common communication & medical phrases (100% offline).
 * - Online fallback via Google Translate GTX endpoint (with 2.5s timeout) so any
 *   arbitrary spoken sentence translates cleanly inside both the Web app and Android APK.
 */

export type CaptionDisplayLang = "original" | "en" | "te" | "hi";

const PHRASE_TABLE: Array<Record<"en" | "te" | "hi", string>> = [
  { en: "Hello", te: "నమస్కారం", hi: "नमस्ते" },
  { en: "Hi", te: "హలో", hi: "नमस्ते" },
  { en: "How are you?", te: "మీరు ఎలా ఉన్నారు?", hi: "आप कैसे हैं?" },
  { en: "I am fine", te: "నేను బాగున్నాను", hi: "मैं ठीक हूँ" },
  { en: "Yes", te: "అవును", hi: "हाँ" },
  { en: "No", te: "కాదు", hi: "नहीं" },
  { en: "Thank you", te: "ధన్యవాదాలు", hi: "धन्यवाद" },
  { en: "Please wait", te: "దయచేసి ఆగండి", hi: "कृपया रुकिए" },
  { en: "I need water", te: "నాకు నీళ్ళు కావాలి", hi: "मुझे पानी चाहिए" },
  { en: "I need help", te: "నాకు సహాయం కావాలి", hi: "मुझे मदद चाहिए" },
  { en: "I am in pain", te: "నాకు నొప్పిగా ఉంది", hi: "मुझे दर्द हो रहा है" },
  { en: "Call the doctor", te: "డాక్టర్‌ని పిలవండి", hi: "डॉक्टर को बुलाइए" },
  { en: "Can you hear me?", te: "మీకు నా మాట వినిపిస్తుందా?", hi: "क्या आपको मेरी आवाज़ सुनाई दे रही है?" },
  { en: "Please speak slowly", te: "దయచేసి నెమ్మదిగా మాట్లాడండి", hi: "कृपया धीरे बोलिए" },
  { en: "I understand", te: "నాకు అర్థమైంది", hi: "मुझे समझ आ गया" },
  { en: "Okay", te: "సరే", hi: "ठीक है" },
  { en: "Goodbye", te: "వెళ్ళొస్తాను", hi: "अलविदा" },
];

function lookupOfflinePhrase(text: string, targetLang: "en" | "te" | "hi"): string | null {
  const norm = text.trim().toLowerCase().replace(/[?.!,]+$/g, "");
  if (!norm) return null;
  for (const row of PHRASE_TABLE) {
    for (const key of ["en", "te", "hi"] as const) {
      if (row[key].toLowerCase().replace(/[?.!,]+$/g, "") === norm) {
        return row[targetLang];
      }
    }
  }
  return null;
}

const translationCache = new Map<string, string>();

export async function translateCaptionText(
  text: string,
  targetLang: CaptionDisplayLang,
  sourceLang?: string
): Promise<{ text: string; original?: string }> {
  const clean = text.trim();
  if (!clean || targetLang === "original") {
    return { text: clean };
  }
  if (sourceLang && sourceLang === targetLang) {
    return { text: clean };
  }

  const cacheKey = `${targetLang}:${clean}`;
  const cached = translationCache.get(cacheKey);
  if (cached) {
    return cached === clean ? { text: clean } : { text: cached, original: clean };
  }

  const offlineHit = lookupOfflinePhrase(clean, targetLang);
  if (offlineHit) {
    translationCache.set(cacheKey, offlineHit);
    return offlineHit === clean ? { text: clean } : { text: offlineHit, original: clean };
  }

  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return { text: clean };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const sl = sourceLang && (sourceLang === "en" || sourceLang === "te" || sourceLang === "hi") ? sourceLang : "auto";
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${targetLang}&dt=t&q=${encodeURIComponent(clean)}`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return { text: clean };
    const data = (await res.json()) as unknown;
    if (Array.isArray(data) && Array.isArray(data[0])) {
      const translated = (data[0] as Array<Array<unknown>>)
        .map((seg) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : ""))
        .join("")
        .trim();
      if (translated) {
        translationCache.set(cacheKey, translated);
        return translated === clean ? { text: clean } : { text: translated, original: clean };
      }
    }
  } catch {
    // Network timeout or offline: keep original caption cleanly
  } finally {
    clearTimeout(timer);
  }

  return { text: clean };
}
