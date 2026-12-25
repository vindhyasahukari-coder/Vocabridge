/**
 * /api/transcribe/route.ts
 * Optional Deepgram cloud Speech-to-Text endpoint (supports English, Telugu, Hindi).
 * POST multipart/form-data with "audio" file (or raw audio body) and optional "lang" query param.
 * Returns { transcript, detectedLang, provider: "deepgram" }
 */
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const apiKey = process.env.DEEPGRAM_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "DEEPGRAM_API_KEY is not configured.", demoMode: true },
      { status: 503 }
    );
  }

  try {
    const langParam = req.nextUrl.searchParams.get("lang");
    const contentType = req.headers.get("content-type") ?? "";
    let audioBuffer: ArrayBuffer;
    let mimeType = "audio/webm";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("audio");
      if (!file || !(file instanceof Blob)) {
        return NextResponse.json({ error: "Missing audio file." }, { status: 400 });
      }
      audioBuffer = await file.arrayBuffer();
      if (file.type) mimeType = file.type;
    } else {
      audioBuffer = await req.arrayBuffer();
      if (contentType) mimeType = contentType;
    }

    if (audioBuffer.byteLength === 0) {
      return NextResponse.json({ error: "Empty audio payload." }, { status: 400 });
    }

    const qs = new URLSearchParams({
      model: "nova-2",
      smart_format: "true",
    });
    if (langParam && ["en", "te", "hi", "en-IN", "te-IN", "hi-IN"].includes(langParam)) {
      qs.set("language", langParam.split("-")[0]);
    } else {
      qs.set("detect_language", "true");
    }

    const res = await fetch(`https://api.deepgram.com/v1/listen?${qs.toString()}`, {
      method: "POST",
      headers: {
        Authorization: `Token ${apiKey}`,
        "Content-Type": mimeType,
      },
      body: audioBuffer,
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Deepgram HTTP ${res.status}` },
        { status: res.status }
      );
    }

    const data = (await res.json()) as {
      results?: {
        channels?: Array<{
          detected_language?: string;
          alternatives?: Array<{ transcript?: string; confidence?: number }>;
        }>;
      };
    };

    const channel = data.results?.channels?.[0];
    const alt = channel?.alternatives?.[0];
    return NextResponse.json({
      transcript: alt?.transcript?.trim() ?? "",
      confidence: alt?.confidence ?? 0,
      detectedLang: channel?.detected_language ?? langParam ?? "en",
      provider: "deepgram",
      demoMode: false,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Transcription failed";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
