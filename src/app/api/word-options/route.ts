/**
 * POST /api/word-options
 * Generates 4 genuinely meaningful, natural spoken sentences for ANY single word
 * (in English, Telugu, or Hindi) using Gemini 3.1 Flash-Lite, with full CORS
 * headers so both web and the Capacitor Android APK can call it directly.
 */
import { NextResponse } from "next/server";
import { getSingleWordOptions, type SingleWordOption } from "@/lib/intentLock";

export const runtime = "nodejs";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function jsonCors(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: CORS_HEADERS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: Request) {
  let body: { word?: string; lang?: string };
  try {
    body = await req.json();
  } catch {
    return jsonCors({ error: "invalid-json" }, 400);
  }

  const clean = (body.word ?? "").trim().replace(/[?.!,]+$/g, "");
  const lang = body.lang === "te" || body.lang === "hi" ? body.lang : "en";
  if (!clean || clean.split(/\s+/).length !== 1 || clean.length < 2 || /^\d+$/.test(clean)) {
    return jsonCors({ options: [], provider: "none" }, 200);
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || process.env.NEXT_PUBLIC_DEMO_MODE === "true") {
    return jsonCors({ options: getSingleWordOptions(clean, lang), provider: "offline" }, 200);
  }

  const langLabel = lang === "te" ? "Telugu (తెలుగు script)" : lang === "hi" ? "Hindi (हिन्दी script)" : "English";

  const systemPrompt = `You help a person with a speech disability communicate quickly on a phone call or in person.
Given a SINGLE word, generate exactly 4 SHORT, natural, everyday, grammatically accurate spoken sentences someone might actually mean when typing that word.
Rules:
- Output ONLY a valid JSON array of 4 objects, no markdown fences, no extra text.
- Each object MUST have: {"label": string, "sentence": string, "intent": "want" | "dont-want" | "question" | "urgent"}
- Use these 4 intents in order:
  1. "want": positive statement / need / desire appropriate to the word's true meaning (e.g. for "Fever" -> "I have a fever."; for "Charger" -> "I need my charger."; for "Sleep" -> "I want to sleep.")
  2. "dont-want": clear negative / opposite meaning (e.g. for "Fever" -> "I don't have a fever now."; for "Charger" -> "I don't need the charger."; for "Sleep" -> "I don't want to sleep yet.")
  3. "question": a natural question using the word (e.g. for "Charger" -> "Where is my charger?"; for "Fever" -> "Do I need medicine for this fever?")
  4. "urgent": a polite request or urgent statement (e.g. for "Charger" -> "Please bring me my charger."; for "Fever" -> "Please check my fever right away.")
- Never produce awkward robotic phrases like "Where is the happy?" or "I want to talk about charger."
- Keep every sentence concise (3 to 9 words).
- Language for both "label" and "sentence": ${langLabel}.`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: `Word: ${clean}` }] }],
          generationConfig: { temperature: 0.25, maxOutputTokens: 320 },
        }),
      }
    );
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned) as Array<{
      label?: string;
      sentence?: string;
      intent?: string;
    }>;

    const validIntents = new Set(["want", "dont-want", "question", "urgent"]);
    const options: SingleWordOption[] = parsed
      .filter((o) => o && typeof o.sentence === "string" && o.sentence.trim().length > 2)
      .slice(0, 4)
      .map((o) => ({
        label: (o.label || "").trim().slice(0, 24) || "Option",
        sentence: o.sentence!.trim(),
        intent: (validIntents.has(o.intent ?? "") ? o.intent : "want") as SingleWordOption["intent"],
      }));

    if (options.length === 0) {
      throw new Error("No valid options parsed");
    }
    return jsonCors({ options, provider: "gemini" }, 200);
  } catch (err) {
    console.error("word-options error:", err);
    return jsonCors({ options: getSingleWordOptions(clean, lang), provider: "offline" }, 200);
  }
}
