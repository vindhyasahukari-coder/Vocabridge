/**
 * /lib/pushNotifications.ts
 * Registers the Android device's FCM token in Supabase `device_push_tokens`
 * and sends a wake-up push request via POST /api/push/call when calling another user.
 */
import { getSupabaseClient } from "@/lib/supabase";

declare global {
  interface Window {
    VocaBridgePush?: {
      hasNotificationPermission: () => boolean;
      requestNotificationPermission: () => void;
      getCachedFcmToken: () => string;
      refreshFcmToken: () => void;
      consumePendingCallIntentJson: () => string;
      clearCallNotification: () => void;
    };
    __vbOnFcmToken?: (token: string) => void;
    __vbOnIncomingCallNotification?: (payloadJson: string) => void;
  }
}

export async function saveDevicePushToken(userId: string, token: string): Promise<boolean> {
  const clean = token.trim();
  if (!userId || !clean) return false;
  const supabase = getSupabaseClient();
  if (!supabase) return false;
  const { error } = await supabase
    .from("device_push_tokens")
    .upsert(
      {
        user_id: userId,
        token: clean,
        platform: "android",
        updated_at: new Date().toISOString(),
      },
      { onConflict: "token" }
    );
  return !error;
}

export function registerNativePushListener(userId: string): () => void {
  if (typeof window === "undefined" || !window.VocaBridgePush) return () => {};

  if (!window.VocaBridgePush.hasNotificationPermission()) {
    window.VocaBridgePush.requestNotificationPermission();
  }

  const cached = window.VocaBridgePush.getCachedFcmToken();
  if (cached) {
    void saveDevicePushToken(userId, cached);
  }

  window.__vbOnFcmToken = (token: string) => {
    void saveDevicePushToken(userId, token);
  };
  window.VocaBridgePush.refreshFcmToken();

  return () => {
    window.__vbOnFcmToken = undefined;
  };
}

const DEFAULT_API_BASE = "https://vocabridge-three.vercel.app";

function getPushApiUrl(): string {
  if (typeof window !== "undefined") {
    const isNativeApk = Boolean(window.VocaBridgePush);
    const isStaticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";
    const isLocalOrigin = window.location.origin.startsWith("http://localhost") || window.location.origin.startsWith("http://127.0.0.1");
    if (isNativeApk || isStaticExport || (window.location.protocol === "https:" && window.location.hostname === "localhost")) {
      const base = (process.env.NEXT_PUBLIC_API_BASE_URL || DEFAULT_API_BASE).replace(/\/$/, "");
      return `${base}/api/push/call`;
    }
    if (!isLocalOrigin && window.location.origin.startsWith("https://")) {
      return `${window.location.origin}/api/push/call`;
    }
  }
  return "/api/push/call";
}

export async function sendIncomingCallPush(params: {
  targetUserId?: string;
  targetPhone?: string;
  callerName: string;
  sessionCode: string;
  callerPeerId: string;
}): Promise<boolean> {
  try {
    const res = await fetch(getPushApiUrl(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });
    return res.ok;
  } catch {
    return false;
  }
}
