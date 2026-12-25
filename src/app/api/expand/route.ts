/**
 * /api/expand/route.ts
 * IntentLock-verified LLM message expansion.
 * POST { text, tone, lang, context }
 * Returns IntentLockAnalysis + { demoMode, llmMs }
 */
import { NextRequest, NextResponse } from "next/server";
import { analyzeIntentLock, detectAmbiguity, expandShorthandLocally } from "@/lib/intentLock";

const TONE_PROMPTS: Record<string, string> = {
  neutral:  "Use a neutral, clear, professional tone.",
  polite:   "Use a warm, polite, and respectful tone.",
  urgent:   "Use a concise, urgent tone that conveys the matter is time-sensitive.",
  friendly: "Use a warm, friendly, conversational tone.",
};

export async function POST(req: NextRequest) {
  const { text, tone = "polite", lang = "en", context = "" } = await req.json();

  const amb = detectAmbiguity(text);
  if (amb.ambiguous) {
    return NextResponse.json({
      expanded: text,
      intentPreserved: false,
      ambiguous: true,
      clarificationQuestion: amb.clarificationQuestion,
      negationPreserved: true,
      segments: [],
      inferredDetails: [],
      unsupportedAdditions: [],
      demoMode: true,
    });
  }

  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true" || (!hasGemini && !hasAnthropic);

  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 120));
    const expanded = expandShorthandLocally(text, tone, lang);
    const analysis = analyzeIntentLock(text, expanded);
    return NextResponse.json({
      ...analysis,
      demoMode: true,
      provider: "offline-intentlock",
    });
  }

  const langLabel = lang === "hi" ? "Hindi" : lang === "te" ? "Telugu" : "English";
  const toneGuide = TONE_PROMPTS[tone] ?? TONE_PROMPTS.polite;
  const systemPrompt = `You are IntentLock, a strict assistive voice expander helping someone with a speech disability communicate clearly during a call.
Your job: take the user's short typed fragment and expand it into natural spoken sentence(s) WITHOUT changing their meaning or inventing any new facts.
Rules:
- Output ONLY the expanded sentence(s). No explanation, no preamble, no quotes.
- STRICT INTENTLOCK: Never add names, times, dates, medications, symptoms, or locations that were not in the user's input.
- Keep it concise — this will be spoken aloud.
- ${toneGuide}
- Language: ${langLabel}. Write entirely in ${langLabel}.
- If context is provided, ensure the tone fits naturally without adding unrequested facts.`;
  const userPrompt = context
    ? `Conversation so far:\n${context}\n\nUser's typed fragment to expand:\n${text}`
    : `User's typed fragment to expand:\n${text}`;

  // Prefer free-tier Google Gemini API when GEMINI_API_KEY is configured
  if (hasGemini) {
    try {
      const t0 = Date.now();
      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.2, maxOutputTokens: 220 },
          }),
        }
      );
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const expanded = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (!expanded) throw new Error("Empty Gemini response");
      const llmMs = Date.now() - t0;
      const analysis = analyzeIntentLock(text, expanded);
      return NextResponse.json({ ...analysis, demoMode: false, provider: "gemini", llmMs });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Gemini error";
      console.error("Gemini expand error:", msg);
      if (!hasAnthropic) {
        const expanded = expandShorthandLocally(text, tone, lang);
        const analysis = analyzeIntentLock(text, expanded);
        return NextResponse.json({ ...analysis, demoMode: true, provider: "offline-intentlock", error: msg }, { status: 200 });
      }
    }
  }

  try {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const t0 = Date.now();
    const message = await client.messages.create({
      model: "claude-3-5-haiku-20241022",
      max_tokens: 220,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    });

    const llmMs = Date.now() - t0;
    const expanded = (message.content[0] as { text: string }).text.trim();
    const analysis = analyzeIntentLock(text, expanded);

    return NextResponse.json({ ...analysis, demoMode: false, provider: "anthropic", llmMs });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "LLM error";
    console.error("LLM expand error:", msg);
    const expanded = expandShorthandLocally(text, tone, lang);
    const analysis = analyzeIntentLock(text, expanded);
    return NextResponse.json(
      { ...analysis, demoMode: true, provider: "offline-intentlock", error: msg },
      { status: 200 }
    );
  }
}
