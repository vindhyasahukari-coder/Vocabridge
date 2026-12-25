/**
 * /api/tts/route.ts
 * Server-side TTS proxy — ElevenLabs streaming.
 * POST { text, voiceId, lang }
 * Returns audio/mpeg stream.
 * Falls back gracefully when ElevenLabs key is missing.
 */
import { NextRequest, NextResponse } from "next/server";

// ElevenLabs voice ID mapping
const VOICE_MAP: Record<string, string> = {
  Rachel:  "21m00Tcm4TlvDq8ikWAM",
  Adam:    "pNInz6obpgDQGcFmaJgB",
  Bella:   "EXAVITQu4vr4xnSDxMaL",
  Josh:    "TxGEqnHWrfWFTfGW9XjX",
  Elli:    "MF3mGyEYCl7XYWbV9V6O",
};

function detectEffectiveLang(text: string, langHint?: string): string {
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  const short = (langHint ?? "en").toLowerCase().slice(0, 2);
  if (short === "te" || short === "hi") return short;
  return "en";
}

export async function POST(req: NextRequest) {
  const { text, voiceId = "Rachel", lang = "en-IN" } = await req.json();

  if (!process.env.ELEVENLABS_API_KEY) {
    return NextResponse.json(
      { error: "ElevenLabs key not configured — use browser TTS fallback", demoMode: true },
      { status: 503 }
    );
  }

  const effectiveLang = detectEffectiveLang(String(text ?? ""), String(lang ?? "en"));
  const elVoiceId = VOICE_MAP[voiceId] ?? VOICE_MAP.Rachel;
  // Use ElevenLabs multilingual v2 for Telugu/Hindi (or any non-English text)
  const modelId = effectiveLang === "en" ? "eleven_multilingual_v2" : "eleven_multilingual_v2";

  try {
    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${elVoiceId}/stream`,
      {
        method: "POST",
        headers: {
          "xi-api-key": process.env.ELEVENLABS_API_KEY,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text,
          model_id: modelId,
          voice_settings: { stability: 0.5, similarity_boost: 0.75 },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`ElevenLabs returned ${response.status}`);
    }

    const audioBuffer = await response.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("TTS proxy error:", err);
    return NextResponse.json(
      { error: "TTS proxy failed", demoMode: true },
      { status: 503 }
    );
  }
}
