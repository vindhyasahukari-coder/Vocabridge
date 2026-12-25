/**
 * /api/suggest/route.ts
 * ContextPulse — Generate 3 contextual suggested replies from recent transcript.
 * POST { transcript, lang }
 * Returns { suggestions: string[], demoMode: boolean }
 */
import { NextRequest, NextResponse } from "next/server";
import { generateContextualSuggestions } from "@/lib/contextPulse";

export async function POST(req: NextRequest) {
  const { transcript, lang = "en" } = await req.json();

  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  const isDemoMode = process.env.NEXT_PUBLIC_DEMO_MODE === "true" || (!hasGemini && !hasAnthropic);

  if (isDemoMode) {
    await new Promise((r) => setTimeout(r, 120));
    return NextResponse.json({
      suggestions: generateContextualSuggestions(transcript ?? "", lang),
      demoMode: true,
      provider: "offline-contextpulse",
    });
  }

  const langLabel = lang === "hi" ? "Hindi" : lang === "te" ? "Telugu" : "English";
  const systemPrompt = `You generate short reply suggestions for someone with a speech disability who is on a phone call.
Generate exactly 3 short, natural replies the user could say in response to what was just said.
Rules:
- Each reply is one sentence, max 15 words.
- Output ONLY a JSON array of 3 strings. No extra text.
- Language: ${langLabel}.`;
  const userPrompt = `Recent conversation:\n${transcript}\n\nGenerate 3 short reply options.`;

  if (hasGemini) {
    try {
      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: { temperature: 0.3, maxOutputTokens: 200 },
          }),
        }
      );
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const raw = (json.candidates?.[0]?.content?.parts?.[0]?.text ?? "")
        .replace(/^```(?:json)?\s*|\s*```$/g, "")
        .trim();
      const suggestions = JSON.parse(raw) as string[];
      if (Array.isArray(suggestions) && suggestions.length > 0) {
        return NextResponse.json({ suggestions: suggestions.slice(0, 3), demoMode: false, provider: "gemini" });
      }
    } catch (err) {
      console.error("Gemini suggest error:", err);
      if (!hasAnthropic) {
        return NextResponse.json({
          suggestions: generateContextualSuggestions(transcript ?? "", lang),
          demoMode: true,
          provider: "offline-contextpulse",
        });
      }
    }
  }

  try {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

    const message = await client.messages.create({
      model: "claude-3-5-haiku-20241022",
      max_tokens: 200,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    });

    const raw = (message.content[0] as { text: string }).text.trim();
    const suggestions = JSON.parse(raw) as string[];
    return NextResponse.json({ suggestions: suggestions.slice(0, 3), demoMode: false, provider: "anthropic" });
  } catch (err) {
    console.error("Suggest error:", err);
    return NextResponse.json({
      suggestions: generateContextualSuggestions(transcript ?? "", lang),
      demoMode: true,
      provider: "offline-contextpulse",
    });
  }
}
