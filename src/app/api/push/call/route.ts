/**
 * POST /api/push/call
 * Sends a high-priority Firebase Cloud Messaging (FCM v1) wake-up push
 * so an Android phone rings even when VocaBridge is closed or in the background.
 *
 * Required server env vars (never put these in NEXT_PUBLIC_* or the Android APK):
 *   - NEXT_PUBLIC_SUPABASE_URL
 *   - SUPABASE_SERVICE_ROLE_KEY
 *   - FIREBASE_PROJECT_ID
 *   - FIREBASE_CLIENT_EMAIL
 *   - FIREBASE_PRIVATE_KEY
 */
import crypto from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function getGoogleAccessToken(clientEmail: string, privateKey: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64Url(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    })
  );
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  const signature = base64Url(signer.sign(privateKey.replace(/\\n/g, "\n")));
  const jwt = `${header}.${claim}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  if (!tokenRes.ok) {
    throw new Error(`OAuth token error: ${tokenRes.status}`);
  }
  const data = (await tokenRes.json()) as { access_token: string };
  return data.access_token;
}

export async function POST(req: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const firebaseProjectId = process.env.FIREBASE_PROJECT_ID;
  const firebaseClientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const firebasePrivateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!supabaseUrl || !serviceRoleKey || !firebaseProjectId || !firebaseClientEmail || !firebasePrivateKey) {
    return NextResponse.json(
      {
        error: "push-not-configured",
        message:
          "Configure Supabase (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) and Firebase FCM v1 (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY) to enable closed-app wake-up calling.",
      },
      { status: 503 }
    );
  }

  let body: {
    type?: "incoming_call" | "chat_message";
    targetUserId?: string;
    targetPhone?: string;
    callerName?: string;
    messageText?: string;
    sessionCode?: string;
    callerPeerId?: string;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid-json" }, { status: 400 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let userId = body.targetUserId ?? null;
  if (!userId && body.targetPhone) {
    const digits = body.targetPhone.replace(/\D/g, "").slice(-10);
    if (digits.length === 10) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("phone_number", digits)
        .eq("phone_discoverable", true)
        .limit(1)
        .maybeSingle();
      userId = profile?.id ?? null;
    }
  }

  if (!userId) {
    return NextResponse.json({ error: "recipient-not-found" }, { status: 404 });
  }

  const { data: tokens, error: tokErr } = await supabase
    .from("device_push_tokens")
    .select("token")
    .eq("user_id", userId);

  if (tokErr || !tokens || tokens.length === 0) {
    return NextResponse.json({ error: "no-push-token" }, { status: 404 });
  }

  try {
    const accessToken = await getGoogleAccessToken(firebaseClientEmail, firebasePrivateKey);
    const fcmUrl = `https://fcm.googleapis.com/v1/projects/${firebaseProjectId}/messages:send`;

    const results = await Promise.all(
      tokens.map(async ({ token }) => {
        const pushType = body.type === "chat_message" ? "chat_message" : "incoming_call";
        const res = await fetch(fcmUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: {
              token,
              // High-priority data-only payload guarantees VocaBridgeMessagingService.onMessageReceived()
              // runs even when the app is killed, rendering WhatsApp-style Answer/Decline or message alerts.
              android: {
                priority: "high",
                ttl: pushType === "chat_message" ? "3600s" : "30s",
              },
              data: {
                type: pushType,
                callerName: body.callerName ?? "VocaBridge Caller",
                messageText: (body.messageText ?? "").slice(0, 240),
                sessionCode: body.sessionCode ?? "",
                callerPeerId: body.callerPeerId ?? "",
              },
            },
          }),
        });
        return { ok: res.ok, status: res.status };
      })
    );

    const sent = results.filter((r) => r.ok).length;
    return NextResponse.json({ sent, total: results.length });
  } catch (err) {
    console.error("FCM push error:", err);
    return NextResponse.json({ error: "fcm-send-failed" }, { status: 502 });
  }
}
