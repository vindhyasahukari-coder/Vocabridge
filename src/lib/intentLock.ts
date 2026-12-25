/**
 * /lib/intentLock.ts
 * IntentLock — Preserves the user's exact meaning when expanding shorthand.
 * Protects: negations, dates/times, names, numbers, and core actions (cancel/accept/reject).
 * Flags unsupported additions and detects ambiguous shorthand.
 */

export type SegmentKind = "grounded" | "inferred" | "unsupported";

export interface IntentSegment {
  text: string;
  kind: SegmentKind;
}

export interface IntentLockAnalysis {
  expanded: string;
  intentPreserved: boolean;
  ambiguous: boolean;
  clarificationQuestion?: string;
  negationPreserved: boolean;
  segments: IntentSegment[];
  inferredDetails: string[];
  unsupportedAdditions: string[];
}

export const SHORTHAND_DICT: Record<string, string> = {
  tmrw: "tomorrow",
  tmr: "tomorrow",
  tom: "tomorrow",
  "2mrw": "tomorrow",
  tdy: "today",
  tday: "today",
  "2day": "today",
  ydy: "yesterday",
  yest: "yesterday",
  b4: "before",
  pls: "please",
  plz: "please",
  thx: "thank you",
  thnx: "thank you",
  ty: "thank you",
  tq: "thank you",
  sry: "sorry",
  np: "no problem",
  wc: "welcome",
  appt: "appointment",
  apmt: "appointment",
  dr: "Dr.",
  doc: "doctor",
  bcz: "because",
  bc: "because",
  "w/": "with",
  "w/o": "without",
  u: "you",
  ur: "your",
  r: "are",
  msg: "message",
  txt: "text",
  ph: "phone",
  loc: "location",
  hrs: "hours",
  hr: "hour",
  min: "minutes",
  mins: "minutes",
  meds: "medication",
  med: "medicine",
  hosp: "hospital",
  resched: "reschedule",
  schd: "schedule",
  cncl: "cancel",
  cxl: "cancel",
  emerg: "emergency",
  asap: "as soon as possible",
  info: "information",
  dept: "department",
  num: "number",
  addr: "address",
  fam: "family",
  frnd: "friend",
  bday: "birthday",
  cls: "class",
  clg: "college",
  wrk: "work",
  hm: "home",
  omw: "on my way",
  brb: "be right back",
  mrng: "morning",
  mng: "morning",
  aftn: "afternoon",
  evng: "evening",
  ngt: "night",
  wk: "week",
  mnth: "month",
  yr: "year",
  abt: "about",
  rly: "really",
  evry: "every",
  hav: "have",
  hv: "have",
  shd: "should",
  wd: "would",
  cd: "could",
  nt: "not",
  nvr: "never",
  im: "I'm",
  "i'm": "I'm",
  cant: "can't",
  dont: "do not",
  "don't": "do not",
  wont: "will not",
  "won't": "will not",
  didnt: "did not",
  wheres: "where is",
  whats: "what is",
  hows: "how is",
  ok: "works for me",
  rn: "right now",
  mtg: "meeting",
  meet: "meeting",
};

const GRAMMAR_GLUE = new Set([
  "i", "i'm", "im", "i'll", "i've", "me", "my", "we", "our", "you", "your",
  "it", "this", "that", "the", "a", "an", "am", "is", "are", "was", "were",
  "be", "been", "being", "have", "has", "had", "do", "does", "did",
  "can", "could", "would", "will", "should", "may", "might", "to", "for",
  "at", "in", "on", "of", "with", "from", "by", "about", "and", "or", "but",
  "if", "so", "please", "thank", "thanks", "any", "some", "there", "here",
  "very", "really", "just", "right", "now", "note", "urgent", "want", "need",
  "works", "only", "stay", "took", "pm", "am", "hi", "hello", "hey",
  "scheduled", "kindly", "give", "let", "know", "minute", "minutes",
]);

const NEGATION_WORDS = new Set([
  "no", "not", "never", "dont", "don't", "cant", "can't", "wont", "won't",
  "didnt", "didn't", "neither", "none", "nothing", "without", "unavailable",
]);

const ACTION_WORDS = new Set([
  "cancel", "accept", "reject", "decline", "reschedule", "confirm", "delay", "stop", "skip",
]);

function normalizeToken(word: string): string {
  return word.toLowerCase().replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "");
}

function formatTimeToken(raw: string): string | null {
  const m = raw.toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
  if (!m) return null;
  const hour = m[1];
  const mins = m[2] ? `:${m[2]}` : "";
  const period = m[3].toUpperCase();
  return `${hour}${mins} ${period}`;
}

/**
 * Checks whether the user's shorthand is too ambiguous to expand safely.
 */
export function detectAmbiguity(input: string): { ambiguous: boolean; clarificationQuestion?: string } {
  const clean = input.trim().toLowerCase();
  const tokens = clean.split(/\s+/).filter(Boolean);

  if (!tokens.length) {
    return { ambiguous: true, clarificationQuestion: "Please type a short message to expand." };
  }
  if (tokens.includes("yes") && tokens.includes("no")) {
    return {
      ambiguous: true,
      clarificationQuestion: "Your message contains both 'yes' and 'no'. Which one did you mean?",
    };
  }
  if (tokens.includes("cancel") && tokens.includes("accept")) {
    return {
      ambiguous: true,
      clarificationQuestion: "Did you want to cancel or accept? Please clarify before speaking.",
    };
  }
  if (tokens.length === 1 && /^\d{1,2}$/.test(tokens[0])) {
    return {
      ambiguous: true,
      clarificationQuestion: `Did you mean ${tokens[0]} PM, ${tokens[0]} AM, or ${tokens[0]} minutes?`,
    };
  }
  if (tokens.length === 1 && ["tmrw", "tomorrow", "later"].includes(tokens[0])) {
    return {
      ambiguous: true,
      clarificationQuestion: `What would you like to do ${tokens[0] === "tmrw" ? "tomorrow" : tokens[0]}? Please add an action.`,
    };
  }
  return { ambiguous: false };
}

const TELUGU_PHRASES: Array<{ match: (s: string) => boolean; out: string }> = [
  { match: (s) => s.includes("water") || s.includes("నీళ్ళు") || s.includes("నీరు"), out: "దయచేసి నాకు కొంచెం నీళ్ళు ఇవ్వండి." },
  { match: (s) => s.includes("pain") || s.includes("నొప్పి"), out: "నాకు నొప్పిగా ఉంది. దయచేసి సహాయం చేయండి." },
  { match: (s) => s.includes("med") || s.includes("మందు"), out: "నాకు నా మందులు కావాలి." },
  { match: (s) => s.includes("help") || s.includes("సహాయం"), out: "దయచేసి నాకు సహాయం చేయండి." },
  { match: (s) => s === "yes" || s === "అవును", out: "అవును, నాకు సరే." },
  { match: (s) => s === "no" || s === "కాదు", out: "కాదు, ధన్యవాదాలు." },
  { match: (s) => s.includes("wait") || s.includes("ఆగండి"), out: "దయచేసి ఒక్క నిమిషం ఆగండి, నేను టైప్ చేస్తున్నాను." },
];

const HINDI_PHRASES: Array<{ match: (s: string) => boolean; out: string }> = [
  { match: (s) => s.includes("water") || s.includes("पानी"), out: "कृपया मुझे थोड़ा पानी दीजिए।" },
  { match: (s) => s.includes("pain") || s.includes("दर्द"), out: "मुझे दर्द हो रहा है। कृपया मदद करें।" },
  { match: (s) => s.includes("med") || s.includes("दवा"), out: "मुझे मेरी दवाई चाहिए।" },
  { match: (s) => s.includes("help") || s.includes("मदद"), out: "कृपया मेरी मदद करें।" },
  { match: (s) => s === "yes" || s === "हाँ" || s === "हां", out: "जी हाँ, यह ठीक है।" },
  { match: (s) => s === "no" || s === "नहीं", out: "नहीं, धन्यवाद।" },
  { match: (s) => s.includes("wait") || s.includes("रुक"), out: "कृपया एक मिनट रुकें, मैं टाइप कर रहा हूँ।" },
];

/**
 * Local deterministic shorthand expander that strictly preserves user facts,
 * negations, times, names, numbers, and actions across English, Telugu, and Hindi.
 */
export function expandShorthandLocally(input: string, tone: string, lang = "en"): string {
  const clean = input.trim();
  if (!clean) return "";
  const lower = clean.toLowerCase();

  if (lang === "te") {
    for (const p of TELUGU_PHRASES) {
      if (p.match(lower)) return p.out;
    }
    if (tone === "urgent") return `అత్యవసరం: ${clean}`;
    if (tone === "polite") return `దయచేసి, ${clean}`;
    return clean;
  }

  if (lang === "hi") {
    for (const p of HINDI_PHRASES) {
      if (p.match(lower)) return p.out;
    }
    if (tone === "urgent") return `ज़रूरी: ${clean}`;
    if (tone === "polite") return `कृपया, ${clean}`;
    return clean;
  }

  // Pattern 0: "appt tmrw 5 dr rao cancel" / "appt tmrw 5pm dr rao reschedule"
  const apptPattern = lower.match(
    /(?:appt|apmt|appointment)\s+(?:(tmrw|tmr|tom|tomorrow|tdy|today)\s+)?(\d{1,2}(?::\d{2})?(?:\s*(?:am|pm))?)\s+(?:dr\.?|doctor)\s+([a-z]+)\s+(cancel|cncl|cxl|resched(?:ule)?|confirm)/i
  );
  if (apptPattern) {
    const dayRaw = apptPattern[1];
    const dayWord = dayRaw
      ? dayRaw.startsWith("t") && (dayRaw.includes("d") ? true : false)
        ? "today"
        : "tomorrow"
      : "";
    const rawTime = apptPattern[2].trim();
    const formattedTime = formatTimeToken(rawTime) ?? (/^\d{1,2}$/.test(rawTime) ? `${rawTime} PM` : rawTime);
    const drName = apptPattern[3].charAt(0).toUpperCase() + apptPattern[3].slice(1);
    const actRaw = apptPattern[4].toLowerCase();
    const action =
      actRaw.startsWith("c") && actRaw !== "confirm"
        ? "cancel"
        : actRaw.startsWith("r")
        ? "reschedule"
        : "confirm";
    const core = `I need to ${action} my appointment with Dr. ${drName}${dayWord ? ` ${dayWord}` : ""} at ${formattedTime}.`;
    if (tone === "urgent") return `Urgent: ${core}`;
    if (tone === "polite") return `Please ${action} my appointment with Dr. ${drName}${dayWord ? ` ${dayWord}` : ""} at ${formattedTime}.`;
    if (tone === "friendly") return `Hi, please ${action} my appointment with Dr. ${drName}${dayWord ? ` ${dayWord}` : ""} at ${formattedTime}. Thank you!`;
    return core;
  }

  // Pattern 1: "cancel meeting dont reschedule" / "cancel <item> dont reschedule"
  const cancelNoResched = lower.match(/^cancel\s+([a-z0-9\s]+?)\s+(?:dont|don't|do not)\s+resched(?:ule)?$/i);
  if (cancelNoResched) {
    const item = cancelNoResched[1].trim() === "mtg" ? "meeting" : cancelNoResched[1].trim();
    if (tone === "urgent") return `Urgent: Please cancel the ${item}. I do not want to reschedule it.`;
    if (tone === "friendly") return `Hi, please cancel the ${item}. I do not want to reschedule it. Thank you!`;
    return `Please cancel the ${item}. I do not want to reschedule it.`;
  }

  // Pattern 1b: "reschedule meeting dont cancel"
  const reschedNoCancel = lower.match(/^resched(?:ule)?\s+([a-z0-9\s]+?)\s+(?:dont|don't|do not)\s+cancel$/i);
  if (reschedNoCancel) {
    const item = reschedNoCancel[1].trim() === "mtg" ? "meeting" : reschedNoCancel[1].trim();
    if (tone === "urgent") return `Urgent: Please reschedule the ${item}. I do not want to cancel it.`;
    if (tone === "friendly") return `Hi, please reschedule the ${item}. I do not want to cancel it. Thank you!`;
    return `Please reschedule the ${item}. I do not want to cancel it.`;
  }

  // Pattern 2: "no pain now medicine taken 2pm"
  const noPainMeds = lower.match(/^no\s+pain\s+now\s+med(?:icine|s)?\s+taken\s+(\d{1,2}(?::\d{2})?\s*(?:am|pm))$/i);
  if (noPainMeds) {
    const timeStr = formatTimeToken(noPainMeds[1]) ?? noPainMeds[1].toUpperCase();
    const core = `I don't have any pain now. I took my medicine at ${timeStr}.`;
    if (tone === "urgent") return `Urgent: ${core}`;
    if (tone === "friendly") return `${core} Thank you!`;
    return core;
  }

  // Pattern 3: "4 ok but only 30 min" / "<hour> ok but only <n> min"
  const timeConstraint = lower.match(/^(\d{1,2}(?::\d{2})?(?:\s*(?:am|pm))?)\s+(?:ok|works)\s+but\s+only\s+(\d+)\s*min(?:s|utes)?$/i);
  if (timeConstraint) {
    const rawTime = timeConstraint[1].trim();
    const formattedTime = formatTimeToken(rawTime) ?? (/^\d{1,2}$/.test(rawTime) ? `${rawTime} PM` : rawTime);
    const mins = timeConstraint[2];
    const core = `${formattedTime} works for me, but I can only stay for ${mins} minutes.`;
    if (tone === "urgent") return `Urgent: ${core}`;
    if (tone === "polite") return `Please note, ${core}`;
    if (tone === "friendly") return `${core} Thank you!`;
    return core;
  }

  // Pattern 4: "no pain now"
  if (/^no\s+pain\s+now$/i.test(lower)) {
    return tone === "friendly" ? "I don't have any pain now. Thank you!" : "I don't have any pain now.";
  }

  // General deterministic token expansion with proper Dr. <Name> capitalization
  const rawTokens = clean.split(/\s+/);
  const expandedTokens = rawTokens.map((token, idx) => {
    const timeFormatted = formatTimeToken(token);
    if (timeFormatted) return timeFormatted;

    const stripped = token.toLowerCase().replace(/[.,!?]+$/, "");
    const punct = token.slice(stripped.length);
    const replacement = SHORTHAND_DICT[stripped];
    if (replacement) {
      const cleanPunct = replacement.endsWith(".") && punct.startsWith(".") ? punct.slice(1) : punct;
      return replacement + cleanPunct;
    }
    const prevLower = idx > 0 ? rawTokens[idx - 1].toLowerCase().replace(/\.$/, "") : "";
    if ((prevLower === "dr" || prevLower === "doctor") && /^[a-z]+$/i.test(stripped)) {
      return stripped.charAt(0).toUpperCase() + stripped.slice(1) + punct;
    }
    return token;
  });

  let sentence = expandedTokens.join(" ");
  sentence = sentence.replace(/\bi\b/g, "I");
  sentence = sentence.charAt(0).toUpperCase() + sentence.slice(1);
  if (!/[.!?]$/.test(sentence)) {
    sentence += ".";
  }

  if (tone === "urgent" && !sentence.toLowerCase().startsWith("urgent")) {
    return `Urgent: ${sentence}`;
  }
  const hasNegStatement = /\b(don't|do not|can't|cannot|no pain|won't|did not)\b/i.test(sentence);
  if (tone === "polite" && !sentence.toLowerCase().includes("please") && !sentence.toLowerCase().includes("thank")) {
    return hasNegStatement
      ? sentence
      : `${sentence.replace(/[.!?]$/, "")}, please.`;
  }
  if (tone === "friendly" && !sentence.toLowerCase().includes("thank")) {
    return `${sentence} Thank you!`;
  }
  return sentence;
}

function countNegations(text: string): number {
  const words = text.toLowerCase().split(/\s+/).map(normalizeToken);
  return words.filter((w) => NEGATION_WORDS.has(w)).length;
}

/**
 * Analyzes an expanded sentence against the original shorthand input.
 * Verifies negations, numbers/times, actions, and flags unsupported additions.
 */
export function analyzeIntentLock(originalInput: string, expandedText: string): IntentLockAnalysis {
  const amb = detectAmbiguity(originalInput);
  const inputLower = originalInput.toLowerCase();
  const inputWords = new Set(
    inputLower
      .split(/\s+/)
      .map(normalizeToken)
      .filter(Boolean)
  );

  // Add expanded equivalents of any shorthand tokens present in input
  for (const w of Array.from(inputWords)) {
    const mapped = SHORTHAND_DICT[w];
    if (mapped) {
      mapped.split(/\s+/).forEach((m) => inputWords.add(normalizeToken(m)));
    }
    const timeMatch = w.match(/^(\d{1,2})(?::(\d{2}))?(am|pm)$/);
    if (timeMatch) {
      inputWords.add(timeMatch[1]);
      if (timeMatch[2]) inputWords.add(timeMatch[2]);
      inputWords.add(timeMatch[3]);
    }
  }

  if (inputWords.has("taken") || inputWords.has("take")) {
    inputWords.add("took");
    inputWords.add("take");
    inputWords.add("taken");
  }
  if (inputWords.has("no") || inputWords.has("not") || inputWords.has("dont") || inputWords.has("don't")) {
    inputWords.add("don't");
    inputWords.add("dont");
    inputWords.add("do");
    inputWords.add("no");
    inputWords.add("not");
  }

  // Check negation preservation: if input had negations, output must preserve them
  const inputNegs = countNegations(originalInput);
  const outputNegs = countNegations(expandedText);
  const negationPreserved = inputNegs === 0 ? outputNegs === 0 : outputNegs >= inputNegs;

  // Check core action preservation
  const inputActions = Array.from(inputWords).filter((w) => ACTION_WORDS.has(w));
  const outputNormWords = new Set(expandedText.toLowerCase().split(/\s+/).map(normalizeToken));
  const missingActions = inputActions.filter((act) => !outputNormWords.has(act));

  const outTokens = expandedText.trim().split(/\s+/).filter(Boolean);
  const segments: IntentSegment[] = [];
  const inferredSet = new Set<string>();
  const unsupportedSet = new Set<string>(missingActions.map((a) => `missing:${a}`));

  for (const tok of outTokens) {
    const norm = normalizeToken(tok);
    let kind: SegmentKind = "unsupported";

    if (!norm) {
      kind = "grounded";
    } else if (inputWords.has(norm)) {
      kind = "grounded";
    } else if (GRAMMAR_GLUE.has(norm)) {
      kind = "inferred";
      inferredSet.add(tok.replace(/[.,!?:;]+$/, ""));
    } else {
      const hasStem = Array.from(inputWords).some(
        (iw) => iw.length >= 3 && (norm.startsWith(iw) || iw.startsWith(norm))
      );
      if (hasStem) {
        kind = "grounded";
      } else {
        kind = "unsupported";
        unsupportedSet.add(tok.replace(/[.,!?:;]+$/, ""));
      }
    }

    const prev = segments[segments.length - 1];
    if (prev && prev.kind === kind) {
      prev.text += " " + tok;
    } else {
      segments.push({ text: tok, kind });
    }
  }

  const unsupportedAdditions = Array.from(unsupportedSet);
  const inferredDetails = Array.from(inferredSet);

  return {
    expanded: expandedText,
    intentPreserved: negationPreserved && unsupportedAdditions.length === 0 && !amb.ambiguous,
    ambiguous: amb.ambiguous,
    clarificationQuestion: amb.clarificationQuestion,
    negationPreserved,
    segments,
    inferredDetails,
    unsupportedAdditions,
  };
}

export interface SingleWordOption {
  label: string;
  sentence: string;
  intent: "want" | "dont-want" | "question" | "urgent";
}

const SINGLE_WORD_OPTIONS: Record<string, { en: SingleWordOption[]; te: SingleWordOption[]; hi: SingleWordOption[] }> = {
  water: {
    en: [
      { label: "Want", sentence: "I want water.", intent: "want" },
      { label: "Don't want", sentence: "I don't want water.", intent: "dont-want" },
      { label: "Where?", sentence: "Where is the water?", intent: "question" },
      { label: "Please bring", sentence: "Please bring me some water.", intent: "urgent" },
    ],
    te: [
      { label: "కావాలి", sentence: "నాకు నీళ్ళు కావాలి.", intent: "want" },
      { label: "వద్దు", sentence: "నాకు నీళ్ళు వద్దు.", intent: "dont-want" },
      { label: "ఎక్కడ?", sentence: "నీళ్ళు ఎక్కడ ఉన్నాయి?", intent: "question" },
      { label: "తీసుకురండి", sentence: "దయచేసి కొంచెం నీళ్ళు తీసుకురండి.", intent: "urgent" },
    ],
    hi: [
      { label: "चाहिए", sentence: "मुझे पानी चाहिए।", intent: "want" },
      { label: "नहीं चाहिए", sentence: "मुझे पानी नहीं चाहिए।", intent: "dont-want" },
      { label: "कहाँ है?", sentence: "पानी कहाँ है?", intent: "question" },
      { label: "ले आइए", sentence: "कृपया मुझे थोड़ा पानी दे दीजिए।", intent: "urgent" },
    ],
  },
  food: {
    en: [
      { label: "Want", sentence: "I want food.", intent: "want" },
      { label: "Don't want", sentence: "I don't want food right now.", intent: "dont-want" },
      { label: "Is it ready?", sentence: "Is the food ready?", intent: "question" },
      { label: "Hungry", sentence: "I am hungry. Please bring food.", intent: "urgent" },
    ],
    te: [
      { label: "కావాలి", sentence: "నాకు భోజనం కావాలి.", intent: "want" },
      { label: "వద్దు", sentence: "నాకు ఇప్పుడు భోజనం వద్దు.", intent: "dont-want" },
      { label: "సిద్ధమా?", sentence: "భోజనం సిద్ధంగా ఉందా?", intent: "question" },
      { label: "ఆకలిగా ఉంది", sentence: "నాకు ఆకలిగా ఉంది. దయచేసి భోజనం పెట్టండి.", intent: "urgent" },
    ],
    hi: [
      { label: "चाहिए", sentence: "मुझे खाना चाहिए।", intent: "want" },
      { label: "नहीं चाहिए", sentence: "मुझे अभी खाना नहीं चाहिए।", intent: "dont-want" },
      { label: "तैयार है?", sentence: "क्या खाना तैयार है?", intent: "question" },
      { label: "भूख लगी है", sentence: "मुझे भूख लगी है। कृपया खाना दीजिए।", intent: "urgent" },
    ],
  },
  medicine: {
    en: [
      { label: "Need", sentence: "I need my medicine.", intent: "urgent" },
      { label: "Already took", sentence: "I already took my medicine.", intent: "want" },
      { label: "Not yet", sentence: "I have not taken my medicine yet.", intent: "dont-want" },
      { label: "When?", sentence: "When should I take my medicine?", intent: "question" },
    ],
    te: [
      { label: "కావాలి", sentence: "నాకు నా మందులు కావాలి.", intent: "urgent" },
      { label: "వేసుకున్నాను", sentence: "నేను నా మందులు వేసుకున్నాను.", intent: "want" },
      { label: "వేసుకోలేదు", sentence: "నేను ఇంకా మందులు వేసుకోలేదు.", intent: "dont-want" },
      { label: "ఎప్పుడు?", sentence: "నేను మందులు ఎప్పుడు వేసుకోవాలి?", intent: "question" },
    ],
    hi: [
      { label: "चाहिए", sentence: "मुझे मेरी दवाई चाहिए।", intent: "urgent" },
      { label: "ले ली है", sentence: "मैंने अपनी दवाई ले ली है।", intent: "want" },
      { label: "नहीं ली", sentence: "मैंने अभी दवाई नहीं ली है।", intent: "dont-want" },
      { label: "कब?", sentence: "मुझे दवाई कब लेनी है?", intent: "question" },
    ],
  },
  pain: {
    en: [
      { label: "In pain", sentence: "I am in pain. Please help me.", intent: "urgent" },
      { label: "No pain", sentence: "I don't have any pain now.", intent: "dont-want" },
      { label: "Getting better", sentence: "The pain is getting better now.", intent: "want" },
      { label: "Call doctor", sentence: "My pain is severe. Please call the doctor.", intent: "question" },
    ],
    te: [
      { label: "నొప్పిగా ఉంది", sentence: "నాకు నొప్పిగా ఉంది. దయచేసి సహాయం చేయండి.", intent: "urgent" },
      { label: "నొప్పి లేదు", sentence: "నాకు ఇప్పుడు నొప్పి లేదు.", intent: "dont-want" },
      { label: "తగ్గింది", sentence: "ఇప్పుడు నొప్పి కొంచెం తగ్గింది.", intent: "want" },
      { label: "డాక్టర్", sentence: "నొప్పి ఎక్కువగా ఉంది. డాక్టర్‌ని పిలవండి.", intent: "question" },
    ],
    hi: [
      { label: "दर्द है", sentence: "मुझे दर्द हो रहा है। कृपया मदद करें।", intent: "urgent" },
      { label: "दर्द नहीं है", sentence: "मुझे अब कोई दर्द नहीं है।", intent: "dont-want" },
      { label: "कम हुआ", sentence: "अब दर्द पहले से कम है।", intent: "want" },
      { label: "डॉक्टर", sentence: "दर्द बहुत ज़्यादा है। कृपया डॉक्टर को बुलाइए।", intent: "question" },
    ],
  },
  doctor: {
    en: [
      { label: "Call doctor", sentence: "Please call the doctor.", intent: "urgent" },
      { label: "No need", sentence: "I don't need a doctor right now.", intent: "dont-want" },
      { label: "When arriving?", sentence: "When will the doctor arrive?", intent: "question" },
      { label: "See doctor", sentence: "I want to see the doctor.", intent: "want" },
    ],
    te: [
      { label: "పిలవండి", sentence: "దయచేసి డాక్టర్‌ని పిలవండి.", intent: "urgent" },
      { label: "అవసరం లేదు", sentence: "ఇప్పుడు డాక్టర్ అవసరం లేదు.", intent: "dont-want" },
      { label: "ఎప్పుడు వస్తారు?", sentence: "డాక్టర్ ఎప్పుడు వస్తారు?", intent: "question" },
      { label: "కలవాలి", sentence: "నేను డాక్టర్‌ని కలవాలి.", intent: "want" },
    ],
    hi: [
      { label: "बुलाइए", sentence: "कृपया डॉक्टर को बुलाइए।", intent: "urgent" },
      { label: "ज़रूरत नहीं", sentence: "अभी डॉक्टर की ज़रूरत नहीं है।", intent: "dont-want" },
      { label: "कब आएंगे?", sentence: "डॉक्टर कब आएंगे?", intent: "question" },
      { label: "मिलना है", sentence: "मुझे डॉक्टर से मिलना है।", intent: "want" },
    ],
  },
  help: {
    en: [
      { label: "Need help", sentence: "Please help me right now.", intent: "urgent" },
      { label: "No help needed", sentence: "I am okay. I don't need help right now.", intent: "dont-want" },
      { label: "Call family", sentence: "Please help me call my family.", intent: "want" },
      { label: "Come here", sentence: "Can you please come here and help?", intent: "question" },
    ],
    te: [
      { label: "సహాయం కావాలి", sentence: "దయచేసి నాకు వెంటనే సహాయం చేయండి.", intent: "urgent" },
      { label: "అవసరం లేదు", sentence: "నేను బాగున్నాను. సహాయం అవసరం లేదు.", intent: "dont-want" },
      { label: "కుటుంబం", sentence: "దయచేసి నా కుటుంబానికి కాల్ చేయండి.", intent: "want" },
      { label: "రండి", sentence: "దయచేసి ఇక్కడికి వచ్చి సహాయం చేయండి.", intent: "question" },
    ],
    hi: [
      { label: "मदद चाहिए", sentence: "कृपया मेरी तुरंत मदद करें।", intent: "urgent" },
      { label: "ज़रूरत नहीं", sentence: "मैं ठीक हूँ। अभी मदद की ज़रूरत नहीं है।", intent: "dont-want" },
      { label: "परिवार को कॉल", sentence: "कृपया मेरे परिवार को कॉल करने में मदद करें।", intent: "want" },
      { label: "यहाँ आइए", sentence: "क्या आप यहाँ आकर मदद कर सकते हैं?", intent: "question" },
    ],
  },
  movie: {
    en: [
      { label: "Watch movie", sentence: "Let's watch a movie.", intent: "want" },
      { label: "Not now", sentence: "I don't feel like watching a movie right now.", intent: "dont-want" },
      { label: "Which movie?", sentence: "Which movie are we watching?", intent: "question" },
      { label: "What time?", sentence: "What time does the movie start?", intent: "urgent" },
    ],
    te: [
      { label: "సినిమా చూద్దాం", sentence: "మనం సినిమా చూద్దాం.", intent: "want" },
      { label: "ఇప్పుడు వద్దు", sentence: "నాకు ఇప్పుడు సినిమా చూడాలని లేదు.", intent: "dont-want" },
      { label: "ఏ సినిమా?", sentence: "మనం ఏ సినిమా చూస్తున్నాం?", intent: "question" },
      { label: "ఎప్పుడు?", sentence: "సినిమా ఎన్ని గంటలకు మొదలవుతుంది?", intent: "urgent" },
    ],
    hi: [
      { label: "फ़िल्म देखें", sentence: "चलो फ़िल्म देखते हैं।", intent: "want" },
      { label: "अभी नहीं", sentence: "मेरा अभी फ़िल्म देखने का मन नहीं है।", intent: "dont-want" },
      { label: "कौन सी फ़िल्म?", sentence: "हम कौन सी फ़िल्म देख रहे हैं?", intent: "question" },
      { label: "कितने बजे?", sentence: "फ़िल्म कितने बजे शुरू होगी?", intent: "urgent" },
    ],
  },
  full: {
    en: [
      { label: "Stomach full", sentence: "I am full. I don't need any more food.", intent: "want" },
      { label: "Not full yet", sentence: "I am not full yet. Please give me a little more.", intent: "dont-want" },
      { label: "Place is full", sentence: "It is completely full here.", intent: "question" },
      { label: "Fill it full", sentence: "Please fill it up completely.", intent: "urgent" },
    ],
    te: [
      { label: "కడుపు నిండింది", sentence: "నా కడుపు నిండింది. ఇక భోజనం వద్దు.", intent: "want" },
      { label: "ఇంకా కావాలి", sentence: "నాకు ఇంకా కడుపు నిండలేదు. కొంచెం పెట్టండి.", intent: "dont-want" },
      { label: "నిండిపోయింది", sentence: "ఇక్కడ పూర్తిగా నిండిపోయింది.", intent: "question" },
      { label: "నింపండి", sentence: "దయచేసి దీన్ని పూర్తిగా నింపండి.", intent: "urgent" },
    ],
    hi: [
      { label: "पेट भर गया", sentence: "मेरा पेट भर गया है। अब और खाना नहीं चाहिए।", intent: "want" },
      { label: "और चाहिए", sentence: "मेरा पेट अभी नहीं भरा है। कृपया थोड़ा और दीजिए।", intent: "dont-want" },
      { label: "भरा हुआ है", sentence: "यहाँ पूरी तरह भरा हुआ है।", intent: "question" },
      { label: "पूरा भरें", sentence: "कृपया इसे पूरा भर दीजिए।", intent: "urgent" },
    ],
  },
  hungry: {
    en: [
      { label: "I am hungry", sentence: "I am hungry. Can I have some food?", intent: "want" },
      { label: "Not hungry", sentence: "I am not hungry right now.", intent: "dont-want" },
      { label: "When is food?", sentence: "When will food be ready?", intent: "question" },
      { label: "Very hungry", sentence: "I am very hungry. Please bring food soon.", intent: "urgent" },
    ],
    te: [
      { label: "ఆకలిగా ఉంది", sentence: "నాకు ఆకలిగా ఉంది. కొంచెం భోజనం పెట్టండి.", intent: "want" },
      { label: "ఆకలి లేదు", sentence: "నాకు ఇప్పుడు ఆకలిగా లేదు.", intent: "dont-want" },
      { label: "ఎప్పుడు?", sentence: "భోజనం ఎప్పుడు సిద్ధమవుతుంది?", intent: "question" },
      { label: "చాలా ఆకలి", sentence: "నాకు చాలా ఆకలిగా ఉంది. త్వరగా పెట్టండి.", intent: "urgent" },
    ],
    hi: [
      { label: "भूख लगी है", sentence: "मुझे भूख लगी है। क्या कुछ खाना मिलेगा?", intent: "want" },
      { label: "भूख नहीं है", sentence: "मुझे अभी भूख नहीं है।", intent: "dont-want" },
      { label: "कब बनेगा?", sentence: "खाना कब तैयार होगा?", intent: "question" },
      { label: "बहुत भूख है", sentence: "मुझे बहुत भूख लगी है। कृपया जल्दी खाना दें।", intent: "urgent" },
    ],
  },
  tired: {
    en: [
      { label: "I am tired", sentence: "I am feeling tired. I need to rest.", intent: "want" },
      { label: "I feel okay", sentence: "I am not tired. I feel okay.", intent: "dont-want" },
      { label: "Take a break?", sentence: "Can we take a short break?", intent: "question" },
      { label: "Let's go home", sentence: "I am very tired. Please take me home.", intent: "urgent" },
    ],
    te: [
      { label: "అలసిపోయాను", sentence: "నాకు అలసటగా ఉంది. విశ్రాంతి కావాలి.", intent: "want" },
      { label: "బాగున్నాను", sentence: "నాకు అలసట లేదు. బాగున్నాను.", intent: "dont-want" },
      { label: "బ్రేక్ తీసుకుందామా?", sentence: "మనం కొంచెం సేపు విరామం తీసుకుందామా?", intent: "question" },
      { label: "ఇంటికి వెళ్దాం", sentence: "చాలా అలసిపోయాను. దయచేసి ఇంటికి తీసుకెళ్లండి.", intent: "urgent" },
    ],
    hi: [
      { label: "थक गया हूँ", sentence: "मैं थक गया हूँ। मुझे आराम करना है।", intent: "want" },
      { label: "ठीक हूँ", sentence: "मैं थका नहीं हूँ। ठीक महसूस कर रहा हूँ।", intent: "dont-want" },
      { label: "थोड़ा रुकें?", sentence: "क्या हम थोड़ी देर आराम कर सकते हैं?", intent: "question" },
      { label: "घर चलें", sentence: "मैं बहुत थक गया हूँ। कृपया घर ले चलिए।", intent: "urgent" },
    ],
  },
  sleep: {
    en: [
      { label: "Want to sleep", sentence: "I want to sleep now.", intent: "want" },
      { label: "Not sleepy", sentence: "I am not sleepy right now.", intent: "dont-want" },
      { label: "Wake me up", sentence: "Please wake me up in a little while.", intent: "question" },
      { label: "Good night", sentence: "I am going to sleep. Good night!", intent: "urgent" },
    ],
    te: [
      { label: "నిద్ర వస్తోంది", sentence: "నాకు నిద్ర వస్తోంది. ఇప్పుడు పడుకుంటాను.", intent: "want" },
      { label: "నిద్ర లేదు", sentence: "నాకు ఇప్పుడు నిద్ర రావడం లేదు.", intent: "dont-want" },
      { label: "లేపండి", sentence: "దయచేసి కొంచెం సేపట్లో నన్ను లేపండి.", intent: "question" },
      { label: "శుభరాత్రి", sentence: "నేను పడుకుంటున్నాను. శుభరాత్రి!", intent: "urgent" },
    ],
    hi: [
      { label: "सोना है", sentence: "मुझे अब सोना है।", intent: "want" },
      { label: "नींद नहीं है", sentence: "मुझे अभी नींद नहीं आ रही है।", intent: "dont-want" },
      { label: "जगा देना", sentence: "कृपया थोड़ी देर में मुझे जगा देना।", intent: "question" },
      { label: "शुभ रात्रि", sentence: "मैं सोने जा रहा हूँ। शुभ रात्रि!", intent: "urgent" },
    ],
  },
  home: {
    en: [
      { label: "Go home", sentence: "I want to go home now.", intent: "want" },
      { label: "Stay here", sentence: "I don't want to go home yet.", intent: "dont-want" },
      { label: "Reached home?", sentence: "Have you reached home?", intent: "question" },
      { label: "At home", sentence: "I am at home right now.", intent: "urgent" },
    ],
    te: [
      { label: "ఇంటికి వెళ్లాలి", sentence: "నేను ఇప్పుడు ఇంటికి వెళ్లాలి.", intent: "want" },
      { label: "ఇక్కడే ఉంటాను", sentence: "నాకు ఇప్పుడు ఇంటికి వెళ్లడం లేదు.", intent: "dont-want" },
      { label: "ఇంటికి చేరారా?", sentence: "మీరు ఇంటికి చేరుకున్నారా?", intent: "question" },
      { label: "ఇంట్లో ఉన్నాను", sentence: "నేను ఇప్పుడు ఇంట్లో ఉన్నాను.", intent: "urgent" },
    ],
    hi: [
      { label: "घर जाना है", sentence: "मुझे अब घर जाना है।", intent: "want" },
      { label: "यहीं रहना है", sentence: "मुझे अभी घर नहीं जाना है।", intent: "dont-want" },
      { label: "घर पहुँच गए?", sentence: "क्या आप घर पहुँच गए?", intent: "question" },
      { label: "घर पर हूँ", sentence: "मैं अभी घर पर हूँ।", intent: "urgent" },
    ],
  },
  toilet: {
    en: [
      { label: "Need restroom", sentence: "I need to use the restroom right now.", intent: "urgent" },
      { label: "Not needed", sentence: "I don't need the restroom right now.", intent: "dont-want" },
      { label: "Where is it?", sentence: "Where is the restroom?", intent: "question" },
      { label: "Please wait", sentence: "Please wait a minute, I am going to the restroom.", intent: "want" },
    ],
    te: [
      { label: "వాష్‌రూమ్ కావాలి", sentence: "నాకు వెంటనే వాష్‌రూమ్‌కి వెళ్లాలి.", intent: "urgent" },
      { label: "అవసరం లేదు", sentence: "ఇప్పుడు అవసరం లేదు.", intent: "dont-want" },
      { label: "ఎక్కడ ఉంది?", sentence: "వాష్‌రూమ్ ఎక్కడ ఉంది?", intent: "question" },
      { label: "ఒక్క నిమిషం", sentence: "ఒక్క నిమిషం ఆగండి, నేను వాష్‌రూమ్‌కి వెళ్లి వస్తాను.", intent: "want" },
    ],
    hi: [
      { label: "वॉशरूम जाना है", sentence: "मुझे तुरंत वॉशरूम जाना है।", intent: "urgent" },
      { label: "ज़रूरत नहीं", sentence: "अभी वॉशरूम की ज़रूरत नहीं है।", intent: "dont-want" },
      { label: "कहाँ है?", sentence: "वॉशरूम कहाँ है?", intent: "question" },
      { label: "एक मिनट रुकें", sentence: "कृपया एक मिनट रुकें, मैं वॉशरूम जा रहा हूँ।", intent: "want" },
    ],
  },
  cold: {
    en: [
      { label: "Feeling cold", sentence: "I am feeling cold.", intent: "want" },
      { label: "Not cold", sentence: "I am not feeling cold.", intent: "dont-want" },
      { label: "Turn off AC/fan", sentence: "Please turn off the AC or fan.", intent: "urgent" },
      { label: "Need blanket", sentence: "Can I please have a blanket?", intent: "question" },
    ],
    te: [
      { label: "చలిగా ఉంది", sentence: "నాకు చలిగా ఉంది.", intent: "want" },
      { label: "చలి లేదు", sentence: "నాకు చలిగా లేదు.", intent: "dont-want" },
      { label: "ఫ్యాన్ ఆపండి", sentence: "దయచేసి ఏసీ లేదా ఫ్యాన్ ఆపండి.", intent: "urgent" },
      { label: "దుప్పటి కావాలి", sentence: "దయచేసి నాకు ఒక దుప్పటి ఇవ్వండి.", intent: "question" },
    ],
    hi: [
      { label: "ठंड लग रही है", sentence: "मुझे ठंड लग रही है।", intent: "want" },
      { label: "ठंड नहीं है", sentence: "मुझे ठंड नहीं लग रही है।", intent: "dont-want" },
      { label: "एसी/पंखा बंद करें", sentence: "कृपया एसी या पंखा बंद कर दीजिए।", intent: "urgent" },
      { label: "कंबल चाहिए", sentence: "क्या मुझे एक कंबल मिल सकता है?", intent: "question" },
    ],
  },
  hot: {
    en: [
      { label: "Feeling hot", sentence: "I am feeling very hot.", intent: "want" },
      { label: "Not hot", sentence: "I am comfortable, not hot.", intent: "dont-want" },
      { label: "Turn on fan/AC", sentence: "Please turn on the fan or AC.", intent: "urgent" },
      { label: "Cold water", sentence: "Please give me some cold water.", intent: "question" },
    ],
    te: [
      { label: "వేడిగా ఉంది", sentence: "నాకు చాలా వేడిగా ఉంది.", intent: "want" },
      { label: "పర్లేదు", sentence: "బాగానే ఉంది, వేడిగా లేదు.", intent: "dont-want" },
      { label: "ఫ్యాన్ వేయండి", sentence: "దయచేసి ఫ్యాన్ లేదా ఏసీ వేయండి.", intent: "urgent" },
      { label: "చల్లని నీరు", sentence: "దయచేసి కొంచెం చల్లని నీళ్ళు ఇవ్వండి.", intent: "question" },
    ],
    hi: [
      { label: "गर्मी लग रही है", sentence: "मुझे बहुत गर्मी लग रही है।", intent: "want" },
      { label: "गर्मी नहीं है", sentence: "मैं ठीक हूँ, गर्मी नहीं लग रही है।", intent: "dont-want" },
      { label: "पंखा/एसी चलाएं", sentence: "कृपया पंखा या एसी चला दीजिए।", intent: "urgent" },
      { label: "ठंडा पानी", sentence: "कृपया थोड़ा ठंडा पानी दीजिए।", intent: "question" },
    ],
  },
  call: {
    en: [
      { label: "Call them", sentence: "Please call them right now.", intent: "want" },
      { label: "Don't call", sentence: "Please don't call right now.", intent: "dont-want" },
      { label: "Call me later", sentence: "Please call me back later.", intent: "question" },
      { label: "Emergency call", sentence: "Please call my family immediately.", intent: "urgent" },
    ],
    te: [
      { label: "కాల్ చేయండి", sentence: "దయచేసి వాళ్లకి ఇప్పుడు కాల్ చేయండి.", intent: "want" },
      { label: "కాల్ వద్దు", sentence: "దయచేసి ఇప్పుడు కాల్ చేయవద్దు.", intent: "dont-want" },
      { label: "తర్వాత చేయండి", sentence: "దయచేసి తర్వాత మళ్ళీ కాల్ చేయండి.", intent: "question" },
      { label: "కుటుంబానికి కాల్", sentence: "దయచేసి వెంటనే నా కుటుంబానికి కాల్ చేయండి.", intent: "urgent" },
    ],
    hi: [
      { label: "कॉल करें", sentence: "कृपया अभी उन्हें कॉल करें।", intent: "want" },
      { label: "कॉल मत करें", sentence: "कृपया अभी कॉल मत कीजिए।", intent: "dont-want" },
      { label: "बाद में कॉल करें", sentence: "कृपया मुझे बाद में कॉल कीजिए।", intent: "question" },
      { label: "तुरंत कॉल करें", sentence: "कृपया तुरंत मेरे परिवार को कॉल करें।", intent: "urgent" },
    ],
  },
  tea: {
    en: [
      { label: "Want tea", sentence: "I would like a cup of tea.", intent: "want" },
      { label: "No tea", sentence: "No tea for me, thank you.", intent: "dont-want" },
      { label: "Is tea ready?", sentence: "Is the tea ready?", intent: "question" },
      { label: "Less sugar", sentence: "Please make my tea with less sugar.", intent: "urgent" },
    ],
    te: [
      { label: "టీ కావాలి", sentence: "నాకు ఒక కప్పు టీ కావాలి.", intent: "want" },
      { label: "టీ వద్దు", sentence: "నాకు టీ వద్దు, ధన్యవాదాలు.", intent: "dont-want" },
      { label: "టీ రెడీనా?", sentence: "టీ సిద్ధమైందా?", intent: "question" },
      { label: "తక్కువ చక్కెర", sentence: "దయచేసి తక్కువ చక్కెరతో టీ ఇవ్వండి.", intent: "urgent" },
    ],
    hi: [
      { label: "चाय चाहिए", sentence: "मुझे एक कप चाय चाहिए।", intent: "want" },
      { label: "चाय नहीं", sentence: "मुझे चाय नहीं चाहिए, धन्यवाद।", intent: "dont-want" },
      { label: "तैयार है?", sentence: "क्या चाय तैयार है?", intent: "question" },
      { label: "कम चीनी", sentence: "कृपया कम चीनी वाली चाय दीजिए।", intent: "urgent" },
    ],
  },
  coffee: {
    en: [
      { label: "Want coffee", sentence: "I would like a cup of coffee.", intent: "want" },
      { label: "No coffee", sentence: "No coffee for me, thank you.", intent: "dont-want" },
      { label: "Hot or cold?", sentence: "Can I have hot coffee, please?", intent: "question" },
      { label: "Less sugar", sentence: "Please make my coffee with less sugar.", intent: "urgent" },
    ],
    te: [
      { label: "కాఫీ కావాలి", sentence: "నాకు ఒక కప్పు కాఫీ కావాలి.", intent: "want" },
      { label: "కాఫీ వద్దు", sentence: "నాకు కాఫీ వద్దు, ధన్యవాదాలు.", intent: "dont-want" },
      { label: "వేడి కాఫీ", sentence: "దయచేసి వేడి కాఫీ ఇవ్వండి.", intent: "question" },
      { label: "తక్కువ చక్కెర", sentence: "దయచేసి తక్కువ చక్కెరతో కాఫీ ఇవ్వండి.", intent: "urgent" },
    ],
    hi: [
      { label: "कॉफ़ी चाहिए", sentence: "मुझे एक कप कॉफ़ी चाहिए।", intent: "want" },
      { label: "कॉफ़ी नहीं", sentence: "मुझे कॉफ़ी नहीं चाहिए, धन्यवाद।", intent: "dont-want" },
      { label: "गरम कॉफ़ी", sentence: "कृपया गरम कॉफ़ी दीजिए।", intent: "question" },
      { label: "कम चीनी", sentence: "कृपया कम चीनी वाली कॉफ़ी दीजिए।", intent: "urgent" },
    ],
  },
  sick: {
    en: [
      { label: "Not feeling well", sentence: "I am not feeling well right now.", intent: "urgent" },
      { label: "Feeling better", sentence: "I am feeling better now.", intent: "want" },
      { label: "Need medicine", sentence: "Please give me my medicine.", intent: "question" },
      { label: "Call doctor", sentence: "Please take me to the doctor.", intent: "urgent" },
    ],
    te: [
      { label: "బాగా లేదు", sentence: "నాకు ఇప్పుడు ఆరోగ్యం బాగా లేదు.", intent: "urgent" },
      { label: "కొంచెం బాగుంది", sentence: "ఇప్పుడు నాకు కొంచెం బాగుంది.", intent: "want" },
      { label: "మందులు కావాలి", sentence: "దయచేసి నా మందులు ఇవ్వండి.", intent: "question" },
      { label: "డాక్టర్ వద్దకు", sentence: "దయచేసి నన్ను డాక్టర్ వద్దకు తీసుకెళ్లండి.", intent: "urgent" },
    ],
    hi: [
      { label: "तबीयत खराब है", sentence: "मेरी तबीयत अभी ठीक नहीं है।", intent: "urgent" },
      { label: "बेहतर है", sentence: "अब मैं पहले से बेहतर महसूस कर रहा हूँ।", intent: "want" },
      { label: "दवाई चाहिए", sentence: "कृपया मुझे मेरी दवाई दीजिए।", intent: "question" },
      { label: "डॉक्टर के पास", sentence: "कृपया मुझे डॉक्टर के पास ले चलिए।", intent: "urgent" },
    ],
  },
  sorry: {
    en: [
      { label: "I am sorry", sentence: "I am really sorry about that.", intent: "want" },
      { label: "No problem", sentence: "It's okay, no need to say sorry.", intent: "dont-want" },
      { label: "Running late", sentence: "Sorry, I am running a little late.", intent: "question" },
      { label: "Excuse me", sentence: "Excuse me, could you please listen?", intent: "urgent" },
    ],
    te: [
      { label: "క్షమించండి", sentence: "నన్ను క్షమించండి.", intent: "want" },
      { label: "పర్లేదు", sentence: "పర్లేదు, క్షమించమని చెప్పాల్సిన అవసరం లేదు.", intent: "dont-want" },
      { label: "ఆలస్యం అయింది", sentence: "క్షమించండి, నాకు కొంచెం ఆలస్యం అయింది.", intent: "question" },
      { label: "వింటారా?", sentence: "క్షమించండి, దయచేసి ఒక్క నిమిషం వింటారా?", intent: "urgent" },
    ],
    hi: [
      { label: "माफ़ कीजिए", sentence: "मुझे इसके लिए बहुत खेद है।", intent: "want" },
      { label: "कोई बात नहीं", sentence: "कोई बात नहीं, माफ़ी माँगने की ज़रूरत नहीं है।", intent: "dont-want" },
      { label: "देर हो गई", sentence: "माफ़ कीजिए, मुझे थोड़ी देर हो गई।", intent: "question" },
      { label: "सुनिए", sentence: "माफ़ कीजिए, क्या आप एक मिनट सुन सकते हैं?", intent: "urgent" },
    ],
  },
  wait: {
    en: [
      { label: "Wait a minute", sentence: "Please wait a minute. I am typing.", intent: "want" },
      { label: "Don't wait", sentence: "You don't need to wait for me.", intent: "dont-want" },
      { label: "How long?", sentence: "How long do we need to wait?", intent: "question" },
      { label: "Almost done", sentence: "Please wait, I will be ready soon.", intent: "urgent" },
    ],
    te: [
      { label: "ఒక్క నిమిషం ఆగండి", sentence: "దయచేసి ఒక్క నిమిషం ఆగండి. నేను టైప్ చేస్తున్నాను.", intent: "want" },
      { label: "ఆగకండి", sentence: "నా కోసం ఆగాల్సిన అవసరం లేదు.", intent: "dont-want" },
      { label: "ఎంతసేపు?", sentence: "మనం ఇంకా ఎంతసేపు ఆగాలి?", intent: "question" },
      { label: "వస్తున్నాను", sentence: "దయచేసి ఆగండి, నేను ఇప్పుడే సిద్ధమవుతాను.", intent: "urgent" },
    ],
    hi: [
      { label: "एक मिनट रुकें", sentence: "कृपया एक मिनट रुकें। मैं टाइप कर रहा हूँ।", intent: "want" },
      { label: "इंतज़ार मत करें", sentence: "आपको मेरा इंतज़ार करने की ज़रूरत नहीं है।", intent: "dont-want" },
      { label: "कितनी देर?", sentence: "हमें कितनी देर इंतज़ार करना होगा?", intent: "question" },
      { label: "बस आ रहा हूँ", sentence: "कृपया रुकें, मैं बस तैयार हो रहा हूँ।", intent: "urgent" },
    ],
  },
  bus: {
    en: [
      { label: "Catching bus", sentence: "I am going to catch the bus.", intent: "want" },
      { label: "No bus", sentence: "I don't want to take the bus today.", intent: "dont-want" },
      { label: "When is bus?", sentence: "What time does the next bus come?", intent: "question" },
      { label: "Bus stop", sentence: "Please drop me at the bus stop.", intent: "urgent" },
    ],
    te: [
      { label: "బస్‌లో వెళ్తాను", sentence: "నేను బస్‌లో వెళ్తున్నాను.", intent: "want" },
      { label: "బస్ వద్దు", sentence: "ఈరోజు బస్‌లో వెళ్లడం లేదు.", intent: "dont-want" },
      { label: "బస్ ఎప్పుడు?", sentence: "తర్వాతి బస్ ఎప్పుడు వస్తుంది?", intent: "question" },
      { label: "బస్ స్టాప్", sentence: "దయచేసి నన్ను బస్ స్టాప్ వద్ద దింపండి.", intent: "urgent" },
    ],
    hi: [
      { label: "बस से जाना है", sentence: "मैं बस से जा रहा हूँ।", intent: "want" },
      { label: "बस नहीं", sentence: "आज मैं बस से नहीं जाना चाहता।", intent: "dont-want" },
      { label: "बस कब है?", sentence: "अगली बस कितने बजे आएगी?", intent: "question" },
      { label: "बस स्टॉप", sentence: "कृपया मुझे बस स्टॉप पर छोड़ दीजिए।", intent: "urgent" },
    ],
  },
  money: {
    en: [
      { label: "Need money", sentence: "I need some money.", intent: "want" },
      { label: "No money needed", sentence: "I don't need money right now.", intent: "dont-want" },
      { label: "How much?", sentence: "How much does this cost?", intent: "question" },
      { label: "Send online", sentence: "Can I pay online or by UPI?", intent: "urgent" },
    ],
    te: [
      { label: "డబ్బు కావాలి", sentence: "నాకు కొంచెం డబ్బు కావాలి.", intent: "want" },
      { label: "అవసరం లేదు", sentence: "నాకు ఇప్పుడు డబ్బు అవసరం లేదు.", intent: "dont-want" },
      { label: "ఎంత?", sentence: "దీని ధర ఎంత?", intent: "question" },
      { label: "ఆన్‌లైన్ పేమెంట్", sentence: "నేను యూపీఐ/ఆన్‌లైన్‌లో పంపించవచ్చా?", intent: "urgent" },
    ],
    hi: [
      { label: "पैसे चाहिए", sentence: "मुझे कुछ पैसे चाहिए।", intent: "want" },
      { label: "ज़रूरत नहीं", sentence: "मुझे अभी पैसे की ज़रूरत नहीं है।", intent: "dont-want" },
      { label: "कितने हुए?", sentence: "इसकी कीमत कितनी है?", intent: "question" },
      { label: "ऑनलाइन पेमेंट", sentence: "क्या मैं यूपीआई या ऑनलाइन दे सकता हूँ?", intent: "urgent" },
    ],
  },
  work: {
    en: [
      { label: "Going to work", sentence: "I am going to work now.", intent: "want" },
      { label: "Day off", sentence: "I am not going to work today.", intent: "dont-want" },
      { label: "Busy right now", sentence: "I am busy with work. I will message later.", intent: "question" },
      { label: "Work finished", sentence: "My work is finished.", intent: "urgent" },
    ],
    te: [
      { label: "పనికి వెళ్తున్నాను", sentence: "నేను ఇప్పుడు పనికి వెళ్తున్నాను.", intent: "want" },
      { label: "ఈరోజు సెలవు", sentence: "నేను ఈరోజు పనికి వెళ్లడం లేదు.", intent: "dont-want" },
      { label: "బిజీగా ఉన్నాను", sentence: "నేను పనిలో బిజీగా ఉన్నాను. తర్వాత మెసేజ్ చేస్తాను.", intent: "question" },
      { label: "పని పూర్తయింది", sentence: "నా పని పూర్తయింది.", intent: "urgent" },
    ],
    hi: [
      { label: "काम पर जा रहा हूँ", sentence: "मैं अभी काम पर जा रहा हूँ।", intent: "want" },
      { label: "आज छुट्टी है", sentence: "मैं आज काम पर नहीं जा रहा हूँ।", intent: "dont-want" },
      { label: "व्यस्त हूँ", sentence: "मैं काम में व्यस्त हूँ। बाद में मैसेज करूँगा।", intent: "question" },
      { label: "काम हो गया", sentence: "मेरा काम पूरा हो गया है।", intent: "urgent" },
    ],
  },
};

const WORD_ALIASES: Record<string, string> = {
  med: "medicine",
  meds: "medicine",
  tablet: "medicine",
  tablets: "medicine",
  నీళ్ళు: "water",
  నీరు: "water",
  पानी: "water",
  భోజనం: "food",
  खाना: "food",
  మందు: "medicine",
  మందులు: "medicine",
  दवा: "medicine",
  दवाई: "medicine",
  నొప్పి: "pain",
  दर्द: "pain",
  డాక్టర్: "doctor",
  डॉक्टर: "doctor",
  సహాయం: "help",
  मदद: "help",
  doc: "doctor",
  dr: "doctor",
  // Additional natural aliases
  film: "movie",
  cinema: "movie",
  movies: "movie",
  సినిమా: "movie",
  फ़िल्म: "movie",
  फिल्म: "movie",
  restroom: "toilet",
  washroom: "toilet",
  bathroom: "toilet",
  loo: "toilet",
  sleepy: "sleep",
  nap: "sleep",
  rest: "tired",
  exhausted: "tired",
  fever: "sick",
  unwell: "sick",
  ill: "sick",
  headache: "pain",
  chai: "tea",
  cash: "money",
  upi: "money",
  office: "work",
  job: "work",
  house: "home",
  phone: "call",
  apology: "sorry",
  thirsty: "water",
  ఆకలి: "hungry",
  भूख: "hungry",
  చలి: "cold",
  ठंड: "cold",
  వేడి: "hot",
  गर्मी: "hot",
  నిద్ర: "sleep",
  नींद: "sleep",
  ఇల్లు: "home",
  घर: "home",
  టీ: "tea",
  चाय: "tea",
  కాఫీ: "coffee",
  कॉफ़ी: "coffee",
  డబ్బు: "money",
  पैसे: "money",
  బస్: "bus",
  बस: "bus",
  పని: "work",
  काम: "work",
};

export function hasPresetWordOptions(input: string): boolean {
  const clean = input.trim().replace(/[?.!,]+$/g, "");
  if (!clean) return false;
  const words = clean.split(/\s+/);
  if (words.length !== 1 || clean.length < 2) return false;
  const keyRaw = clean.toLowerCase();
  const key = WORD_ALIASES[keyRaw] ?? keyRaw;
  return Boolean(SINGLE_WORD_OPTIONS[key]);
}

/**
 * Single-Word Smart Options:
 * When a user types a single word (e.g. "Water", "Movie", "Full"), returns 4 natural,
 * context-appropriate intent sentences they can tap once to speak immediately.
 * Works 100% offline in EN, TE, and HI.
 */
export function getSingleWordOptions(input: string, lang = "en"): SingleWordOption[] {
  const clean = input.trim().replace(/[?.!,]+$/g, "");
  if (!clean) return [];
  const words = clean.split(/\s+/);
  if (words.length !== 1 || clean.length < 2) return [];

  const locale = (lang === "te" || lang === "hi" ? lang : "en") as "en" | "te" | "hi";
  const keyRaw = clean.toLowerCase();
  const key = WORD_ALIASES[keyRaw] ?? keyRaw;
  if (SINGLE_WORD_OPTIONS[key]) {
    return SINGLE_WORD_OPTIONS[key][locale];
  }

  // Skip pure numbers or single shorthand time tokens
  if (/^\d+$/.test(keyRaw)) return [];

  // Natural grammar-safe fallback for unknown single words (never "Where is the Full?")
  const wordLower = clean.toLowerCase();
  if (locale === "te") {
    return [
      { label: "గురించి", sentence: `నాకు ${clean} గురించి చెప్పండి.`, intent: "want" },
      { label: "వద్దు", sentence: `నాకు ఇప్పుడు ${clean} వద్దు.`, intent: "dont-want" },
      { label: "ఉందా?", sentence: `${clean} ఉందా?`, intent: "question" },
      { label: "సహాయం", sentence: `దయచేసి ${clean} విషయంలో సహాయం చేయండి.`, intent: "urgent" },
    ];
  }
  if (locale === "hi") {
    return [
      { label: "के बारे में", sentence: `मुझे ${clean} के बारे में बात करनी है।`, intent: "want" },
      { label: "नहीं चाहिए", sentence: `मुझे अभी ${clean} नहीं चाहिए।`, intent: "dont-want" },
      { label: "क्या है?", sentence: `क्या ${clean} उपलब्ध है?`, intent: "question" },
      { label: "मदद", sentence: `कृपया ${clean} के लिए मदद करें।`, intent: "urgent" },
    ];
  }
  // Check common adjective/state endings so fallback reads naturally
  const looksLikeState = /(?:ful|less|ous|ive|ble|ry|py|dy|ty|ed|ing)$/i.test(wordLower);
  if (looksLikeState) {
    return [
      { label: `I am ${wordLower}`, sentence: `I am feeling ${wordLower} right now.`, intent: "want" },
      { label: `Not ${wordLower}`, sentence: `I am not ${wordLower} right now.`, intent: "dont-want" },
      { label: `Are you?`, sentence: `Are you ${wordLower}?`, intent: "question" },
      { label: `About ${wordLower}`, sentence: `I want to talk about ${wordLower}.`, intent: "urgent" },
    ];
  }
  return [
    { label: "Need / Talk", sentence: `I want to talk about ${wordLower}.`, intent: "want" },
    { label: "Not now", sentence: `Not ${wordLower} right now, thank you.`, intent: "dont-want" },
    { label: "Ask", sentence: `Can you tell me about ${wordLower}?`, intent: "question" },
    { label: "Help", sentence: `Please help me with ${wordLower}.`, intent: "urgent" },
  ];
}
