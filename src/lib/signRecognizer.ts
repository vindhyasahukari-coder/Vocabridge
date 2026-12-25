/**
 * /lib/signRecognizer.ts
 * Modular Sign-to-Text Prototype Classifier on MediaPipe 21-point Hand Landmarks.
 *
 * Scope & Honesty Notice:
 * - Uses MediaPipe HandLandmarker (Apache 2.0) 21-point 3D landmarks per hand.
 * - Classifies a small, explicitly documented 8-sign prototype vocabulary using
 *   geometric finger-extension, pinch, and two-hand spatial rules + temporal smoothing.
 * - Does NOT claim full Indian Sign Language (ISL) linguistic translation.
 * - Uncertain poses (< 0.75 confidence) return "uncertain" ("Sign not recognised. Please try again.").
 */

export interface HandLandmark {
  x: number;
  y: number;
  z: number;
}

export type SignId =
  | "HELLO"
  | "THANK_YOU"
  | "YES"
  | "NO"
  | "HELP"
  | "WATER"
  | "FOOD"
  | "WAIT";

export interface SignDefinition {
  id: SignId;
  label: string;
  howToSign: string;
  text: { en: string; te: string; hi: string };
}

export const SUPPORTED_SIGNS: SignDefinition[] = [
  {
    id: "HELLO",
    label: "Hello / Namaste",
    howToSign: "Join both open palms together, or raise one open palm.",
    text: { en: "Hello", te: "నమస్కారం", hi: "नमस्ते" },
  },
  {
    id: "YES",
    label: "Yes",
    howToSign: "Hold a closed fist steadily in front of the camera.",
    text: { en: "Yes", te: "అవును", hi: "हाँ" },
  },
  {
    id: "NO",
    label: "No",
    howToSign: "Extend index and middle fingers together (two fingers up).",
    text: { en: "No", te: "కాదు", hi: "नहीं" },
  },
  {
    id: "THANK_YOU",
    label: "Thank you",
    howToSign: "Hold one flat open hand (4 fingers together, thumb tucked).",
    text: { en: "Thank you", te: "ధన్యవాదాలు", hi: "धन्यवाद" },
  },
  {
    id: "HELP",
    label: "Help",
    howToSign: "Place a closed fist on top of your open other palm.",
    text: { en: "Please help me", te: "దయచేసి సహాయం చేయండి", hi: "कृपया मेरी मदद करें" },
  },
  {
    id: "WATER",
    label: "Water",
    howToSign: "Hold up three middle fingers (index, middle, ring).",
    text: { en: "I need water", te: "నాకు నీళ్ళు కావాలి", hi: "मुझे पानी चाहिए" },
  },
  {
    id: "FOOD",
    label: "Food",
    howToSign: "Pinch thumb and fingertips together toward your mouth/chest.",
    text: { en: "I need food", te: "నాకు భోజనం కావాలి", hi: "मुझे खाना चाहिए" },
  },
  {
    id: "WAIT",
    label: "Please wait",
    howToSign: "Show an open palm with all 5 fingers spread wide.",
    text: { en: "Please wait", te: "దయచేసి ఆగండి", hi: "कृपया रुकें" },
  },
];

export const CONFIDENCE_THRESHOLD = 0.75;

export interface SignRecognitionResult {
  status: "no-hand" | "uncertain" | "recognized";
  signId?: SignId;
  text?: string;
  confidence: number;
  message: string;
}

function dist2D(a: HandLandmark, b: HandLandmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

interface FingerStates {
  thumbExtended: boolean;
  indexExtended: boolean;
  middleExtended: boolean;
  ringExtended: boolean;
  pinkyExtended: boolean;
  extendedCount: number;
  pinchDist: number;
  handScale: number;
}

export function extractFingerStates(lm: HandLandmark[]): FingerStates {
  const wrist = lm[0];
  const middleMcp = lm[9];
  const handScale = Math.max(0.04, dist2D(wrist, middleMcp));

  const isExtended = (tipIdx: number, pipIdx: number) =>
    dist2D(wrist, lm[tipIdx]) > dist2D(wrist, lm[pipIdx]) * 1.12;

  const indexExtended = isExtended(8, 6);
  const middleExtended = isExtended(12, 10);
  const ringExtended = isExtended(16, 14);
  const pinkyExtended = isExtended(20, 18);
  const thumbExtended = dist2D(lm[4], lm[17]) > dist2D(lm[2], lm[17]) * 1.18;

  const extendedCount =
    (thumbExtended ? 1 : 0) +
    (indexExtended ? 1 : 0) +
    (middleExtended ? 1 : 0) +
    (ringExtended ? 1 : 0) +
    (pinkyExtended ? 1 : 0);

  const pinchDist = dist2D(lm[4], lm[8]) / handScale;

  return {
    thumbExtended,
    indexExtended,
    middleExtended,
    ringExtended,
    pinkyExtended,
    extendedCount,
    pinchDist,
    handScale,
  };
}

export function classifyHandLandmarks(
  hands: HandLandmark[][],
  lang: "en" | "te" | "hi" = "en"
): SignRecognitionResult {
  if (!hands || hands.length === 0 || hands[0].length < 21) {
    return {
      status: "no-hand",
      confidence: 0,
      message: "Position your hand(s) inside the frame.",
    };
  }

  const getText = (id: SignId) => {
    const def = SUPPORTED_SIGNS.find((s) => s.id === id)!;
    return def.text[lang] ?? def.text.en;
  };

  // Two-hand signs take priority when 2 hands are visible
  if (hands.length >= 2 && hands[1].length >= 21) {
    const h1 = extractFingerStates(hands[0]);
    const h2 = extractFingerStates(hands[1]);
    const palmDist = dist2D(hands[0][9], hands[1][9]);

    // NAMASTE / HELLO: both hands open & close together
    if (h1.extendedCount >= 4 && h2.extendedCount >= 4 && palmDist < 0.25) {
      return {
        status: "recognized",
        signId: "HELLO",
        text: getText("HELLO"),
        confidence: 0.9,
        message: "Recognised: Hello / Namaste",
      };
    }

    // HELP: one fist + one open palm close together
    const oneFistOneOpen =
      (h1.extendedCount === 0 && h2.extendedCount >= 4) ||
      (h2.extendedCount === 0 && h1.extendedCount >= 4);
    if (oneFistOneOpen && palmDist < 0.32) {
      return {
        status: "recognized",
        signId: "HELP",
        text: getText("HELP"),
        confidence: 0.86,
        message: "Recognised: Please help me",
      };
    }
  }

  // Single-hand classification
  const lm = hands[0];
  const f = extractFingerStates(lm);

  // YES: tight closed fist (0 fingers extended)
  if (f.extendedCount === 0 && f.pinchDist >= 0.25) {
    return {
      status: "recognized",
      signId: "YES",
      text: getText("YES"),
      confidence: 0.85,
      message: "Recognised: Yes",
    };
  }

  // FOOD: thumb & index pinched together while middle/ring/pinky are not a tight fist
  if (f.pinchDist < 0.38 && !f.ringExtended && !f.pinkyExtended) {
    return {
      status: "recognized",
      signId: "FOOD",
      text: getText("FOOD"),
      confidence: 0.82,
      message: "Recognised: I need food",
    };
  }

  // NO: index + middle extended, ring + pinky closed
  if (f.indexExtended && f.middleExtended && !f.ringExtended && !f.pinkyExtended) {
    return {
      status: "recognized",
      signId: "NO",
      text: getText("NO"),
      confidence: 0.83,
      message: "Recognised: No",
    };
  }

  // WATER: 3 fingers (index, middle, ring) extended, pinky closed
  if (f.indexExtended && f.middleExtended && f.ringExtended && !f.pinkyExtended && !f.thumbExtended) {
    return {
      status: "recognized",
      signId: "WATER",
      text: getText("WATER"),
      confidence: 0.84,
      message: "Recognised: I need water",
    };
  }

  // THANK_YOU: 4 fingers extended, thumb tucked
  if (f.indexExtended && f.middleExtended && f.ringExtended && f.pinkyExtended && !f.thumbExtended) {
    return {
      status: "recognized",
      signId: "THANK_YOU",
      text: getText("THANK_YOU"),
      confidence: 0.8,
      message: "Recognised: Thank you",
    };
  }

  // WAIT / HELLO (open 5-finger palm): distinguish by spread between index & pinky
  if (f.extendedCount === 5) {
    const spread = dist2D(lm[8], lm[20]) / f.handScale;
    if (spread >= 0.95) {
      return {
        status: "recognized",
        signId: "WAIT",
        text: getText("WAIT"),
        confidence: 0.81,
        message: "Recognised: Please wait",
      };
    }
    return {
      status: "recognized",
      signId: "HELLO",
      text: getText("HELLO"),
      confidence: 0.78,
      message: "Recognised: Hello",
    };
  }

  return {
    status: "uncertain",
    confidence: 0.4,
    message: "Sign not recognised. Please try again.",
  };
}

/**
 * Temporal smoothing buffer: requires >= 4 matching frames out of the last 6
 * before emitting a stable recognized sign, preventing jitter.
 */
export class TemporalSignBuffer {
  private window: Array<SignId | null> = [];
  private readonly maxFrames = 6;

  push(result: SignRecognitionResult): SignRecognitionResult {
    const id =
      result.status === "recognized" && result.confidence >= CONFIDENCE_THRESHOLD && result.signId
        ? result.signId
        : null;
    this.window.push(id);
    if (this.window.length > this.maxFrames) {
      this.window.shift();
    }

    if (result.status === "no-hand") {
      return result;
    }

    const counts = new Map<SignId, number>();
    for (const item of this.window) {
      if (item) counts.set(item, (counts.get(item) ?? 0) + 1);
    }

    let bestId: SignId | null = null;
    let bestCount = 0;
    for (const [k, v] of counts.entries()) {
      if (v > bestCount) {
        bestId = k;
        bestCount = v;
      }
    }

    if (bestId && bestCount >= 4 && result.signId === bestId) {
      return result;
    }

    return {
      status: "uncertain",
      confidence: result.confidence,
      message: "Sign not recognised. Please try again.",
    };
  }

  reset() {
    this.window = [];
  }
}
