/**
 * /lib/contextPulse.ts
 * ContextPulse — Generates 3 context-aware suggested replies from recent utterances.
 * Shared by /api/suggest and client-side standalone APK fallback.
 */

export function generateContextualSuggestions(transcript: string, lang = "en"): string[] {
  const lines = transcript
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const last = (lines[lines.length - 1] ?? "").toLowerCase();

  if (lang === "te") {
    if (last.includes("reschedule") || last.includes("మార్చ") || last.includes("time") || last.includes("సమయం")) {
      return ["అవును, ఆ సమయం నాకు సరే.", "క్షమించండి, ఆ సమయంలో కుదరదు.", "మరో సమయం చూడగలమా?"];
    }
    if (last.includes("pain") || last.includes("నొప్పి") || last.includes("మందు")) {
      return ["అవును, ఇప్పుడు కొంచెం బాగుంది.", "కాదు, నాకు సహాయం కావాలి.", "నేను మందులు వేసుకున్నాను."];
    }
    return ["అవును, నాకు అర్థమైంది.", "దయచేసి మళ్ళీ చెప్పండి.", "ఒక్క నిమిషం ఆగండి, టైప్ చేస్తున్నాను."];
  }

  if (lang === "hi") {
    if (last.includes("reschedule") || last.includes("समय") || last.includes("बजे")) {
      return ["हाँ, यह समय मेरे लिए ठीक है।", "माफ़ करें, मैं उस समय उपलब्ध नहीं हूँ।", "क्या हम किसी और समय मिल सकते हैं?"];
    }
    if (last.includes("pain") || last.includes("दर्द") || last.includes("दवा")) {
      return ["हाँ, अब थोड़ा बेहतर महसूस हो रहा है।", "नहीं, मुझे अभी मदद चाहिए।", "मैंने अपनी दवाई ले ली है।"];
    }
    return ["जी हाँ, मैं समझ गया।", "कृपया दोबारा बोलिए।", "एक मिनट रुकिए, मैं टाइप कर रहा हूँ।"];
  }

  const timeMatch = last.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
  const mentionedTime = timeMatch ? timeMatch[1].toUpperCase() : null;

  if (last.includes("reschedule")) {
    return [
      "Yes, please reschedule it.",
      "No, I can attend as planned.",
      "What other dates are available?",
    ];
  }

  if (
    last.includes("meeting") ||
    last.includes("appointment") ||
    last.includes("attend") ||
    last.includes("available") ||
    mentionedTime
  ) {
    return [
      mentionedTime ? `Yes, ${mentionedTime} works for me.` : "Yes, that time works for me.",
      "No, I am unavailable then.",
      "Can we meet at a different time instead?",
    ];
  }

  if (last.includes("pain") || last.includes("medicine") || last.includes("feeling") || last.includes("doctor")) {
    return [
      "Yes, I am feeling better now.",
      "No, I still need assistance.",
      "I already took my medicine.",
    ];
  }

  if (last.includes("repeat") || last.includes("hear") || last.includes("understand") || last.includes("clear")) {
    return [
      "Yes, I heard you clearly.",
      "Could you please repeat that?",
      "Please give me a moment to type.",
    ];
  }

  if (last.includes("?")) {
    return [
      "Yes, that works for me.",
      "No, I'm afraid that won't work.",
      "Could you please share more details?",
    ];
  }

  return [
    "Yes, I understand.",
    "Please continue.",
    "Could you please give me a moment to reply?",
  ];
}
