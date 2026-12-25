/**
 * POST /api/push/call
 * Sends a high-priority Firebase Cloud Messaging (FCM v1) wake-up push
 * so an Android phone rings even when VocaBridge is closed or in the background.
 *
 * Includes full CORS headers so the Capacitor Android APK (origin: https://localhost)
 * can invoke this Vercel endpoint directly.
 */
import crypto from "crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function jsonCors(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: CORS_HEADERS });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

function base64Url(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// Cache Google OAuth access token in memory so warm serverless invocations skip
// the extra round-trip to oauth2.googleapis.com (~400-800 ms faster push delivery).
let cachedAccessToken: { token: string; expiresAt: number } | null = null;

async function getGoogleAccessToken(clientEmail: string, privateKey: string): Promise<string> {
  const nowMs = Date.now();
  if (cachedAccessToken && nowMs < cachedAccessToken.expiresAt - 60_000) {
    return cachedAccessToken.token;
  }

  const now = Math.floor(nowMs / 1000);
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
  const data = (await tokenRes.json()) as { access_token: string; expires_in?: number };
  cachedAccessToken = {
    token: data.access_token,
    expiresAt: nowMs + (data.expires_in ?? 3600) * 1000,
  };
  return data.access_token;
}

export async function POST(req: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const firebaseProjectId = process.env.FIREBASE_PROJECT_ID;
  const firebaseClientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const firebasePrivateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!supabaseUrl || !serviceRoleKey || !firebaseProjectId || !firebaseClientEmail || !firebasePrivateKey) {
    return jsonCors(
      {
        error: "push-not-configured",
        message:
          "Configure Supabase (NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) and Firebase FCM v1 (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY) to enable closed-app wake-up calling.",
      },
      503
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
    return jsonCors({ error: "invalid-json" }, 400);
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
    return jsonCors({ error: "recipient-not-found" }, 404);
  }

  const { data: tokens, error: tokErr } = await supabase
    .from("device_push_tokens")
    .select("token")
    .eq("user_id", userId);

  if (tokErr || !tokens || tokens.length === 0) {
    return jsonCors({ error: "no-push-token" }, 404);
  }

  try {
    const accessToken = await getGoogleAccessToken(firebaseClientEmail, firebasePrivateKey);
    const fcmUrl = `https://fcm.googleapis.com/v1/projects/${firebaseProjectId}/messages:send`;

    const results = await Promise.all(
      tokens.map(async ({ token }) => {
        const pushType = body.type === "chat_message" ? "chat_message" : "incoming_call";
        const isMsg = pushType === "chat_message";
        const callerName = body.callerName ?? "VocaBridge Caller";
        const title = isMsg ? callerName : "Incoming VocaBridge Call";
        const notifBody = isMsg
          ? (body.messageText || "New message on VocaBridge").slice(0, 240)
          : `${callerName} is calling you`;

        const res = await fetch(fcmUrl, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${accessToken}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            message: {
              token,
              // Include BOTH notification + data so Google Play Services guarantees
              // delivery on killed apps (even on Xiaomi/OnePlus/Vivo/Oppo/Samsung OEMs).
              notification: {
                title,
                body: notifBody,
              },
              android: {
                priority: "high",
                ttl: isMsg ? "3600s" : "30s",
                notification: {
                  channel_id: isMsg ? "vocabridge_messages" : "vocabridge_calls_v2",
                  title,
                  body: notifBody,
                  sound: isMsg ? "default" : "vb_ringtone",
                  notification_priority: "PRIORITY_MAX",
                  visibility: "PUBLIC",
                },
              },
              data: {
                type: pushType,
                callerName,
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
    return jsonCors({ sent, total: results.length }, 200);
  } catch (err) {
    console.error("FCM push error:", err);
    return jsonCors({ error: "fcm-send-failed" }, 502);
  }
}
