"use client";

import { useState, useEffect } from "react";
import { Mail, Lock, ArrowRight, ShieldCheck, KeyRound, ArrowLeft, UserCheck, Wifi, Users } from "lucide-react";
import { getSupabaseClient } from "@/lib/supabase";

interface Props {
  onAuthenticated: (email?: string, isGuest?: boolean) => void;
}

type AuthView = "welcome" | "guest" | "signin" | "signup" | "forgot";

function GoogleIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export function AuthWelcome({ onAuthenticated }: Props) {
  const [view, setView] = useState<AuthView>("welcome");
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const supabase = getSupabaseClient();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const win = window as unknown as { __vbOnAndroidBack?: () => string };
    win.__vbOnAndroidBack = () => {
      if (showExitConfirm) {
        setShowExitConfirm(false);
        return "handled";
      }
      if (view !== "welcome") {
        setView("welcome");
        setError(null);
        setMessage(null);
        return "handled";
      }
      setShowExitConfirm(true);
      return "handled";
    };
    return () => {
      win.__vbOnAndroidBack = undefined;
    };
  }, [view, showExitConfirm]);

  const handleGoogle = async (forceAccountPicker = true) => {
    setError(null);
    setMessage(null);
    if (!supabase) {
      setError("Supabase Auth is not configured yet. Use 'Continue as Guest' below or add NEXT_PUBLIC_SUPABASE_URL & ANON_KEY.");
      return;
    }
    setLoading(true);
    try {
      // Clear any previous local auth/guest marker so switching accounts starts cleanly
      try {
        sessionStorage.removeItem("vb-auth-guest");
        localStorage.removeItem("vb-auth-guest");
      } catch {
        // Ignore
      }

      const win =
        typeof window !== "undefined"
          ? (window as unknown as {
              VocaBridgeApp?: { openExternalAuth?: (url: string) => void };
              VocaBridgePush?: unknown;
            })
          : undefined;
      const isNativeApk = Boolean(win?.VocaBridgeApp?.openExternalAuth);

      if (isNativeApk) {
        // Open Google OAuth in the real Android Chrome browser (avoids WebView 403 disallowed_useragent)
        // and return directly into the APK via the vocabridge://auth-callback deep link.
        const { data, error: err } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: "vocabridge://auth-callback",
            skipBrowserRedirect: true,
            queryParams: forceAccountPicker ? { prompt: "select_account" } : undefined,
          },
        });
        if (err) {
          setError(err.message);
        } else if (data?.url) {
          win!.VocaBridgeApp!.openExternalAuth!(data.url);
          setMessage("Complete Google sign-in in your browser — you will return to VocaBridge automatically.");
        } else {
          setError("Could not start Google sign-in.");
        }
        return;
      }

      const { error: err } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: typeof window !== "undefined" ? `${window.location.origin}/app` : undefined,
          queryParams: forceAccountPicker ? { prompt: "select_account" } : undefined,
        },
      });
      if (err) setError(err.message);
    } catch {
      setError("Google sign-in failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!supabase) {
      setError("Supabase Auth is not configured. Use 'Continue as Guest' below.");
      return;
    }
    if (view === "signup" && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      if (view === "signup") {
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) {
          setError(err.message);
        } else {
          setMessage("Account created. Check your email to verify, or sign in.");
        }
      } else if (view === "signin") {
        const { data, error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) {
          setError(err.message);
        } else {
          onAuthenticated(data.user?.email ?? email);
        }
      } else if (view === "forgot") {
        const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: typeof window !== "undefined" ? `${window.location.origin}/app` : undefined,
        });
        if (err) {
          setError(err.message);
        } else {
          setMessage("Password reset link sent to your email.");
        }
      }
    } catch {
      setError("Authentication request failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center p-5 android-canvas">
      <div className="w-full max-w-sm space-y-6">
        {/* App Icon + Brand Header (like modern mobile & web apps) */}
        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="h-16 w-16 rounded-2xl bg-white dark:bg-[#14171C] border border-[#E5E7EB] dark:border-neutral-800 shadow-sm flex items-center justify-center overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/icons/logo.png"
              alt="VocaBridge app icon"
              width={48}
              height={48}
              className="h-12 w-12 object-contain rounded-xl"
            />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-700 dark:text-teal-400">
              VocaBridge
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#111315] dark:text-white">
              Every conversation deserves a voice.
            </h1>
            <p className="text-sm text-neutral-500 dark:text-neutral-400">
              Sign in to connect, talk, and read live captions across two phones.
            </p>
          </div>
        </div>

        {view === "welcome" ? (
          <div className="space-y-3">
            <div className="android-group p-4 space-y-3">
              {error && (
                <p
                  role="alert"
                  className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl px-3 py-2 font-medium"
                >
                  {error}
                </p>
              )}

              {message && (
                <p
                  role="status"
                  className="text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 rounded-xl px-3 py-2 font-medium"
                >
                  {message}
                </p>
              )}

              <button
                type="button"
                onClick={() => void handleGoogle(true)}
                disabled={loading}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-[#E5E7EB] dark:border-neutral-700 bg-white dark:bg-[#1C2026] hover:bg-neutral-50 dark:hover:bg-neutral-800 text-[#111315] dark:text-white font-semibold text-sm inline-flex items-center justify-center gap-2.5 shadow-sm transition-colors focus-ring disabled:opacity-50"
              >
                <GoogleIcon className="h-[18px] w-[18px] shrink-0" />
                {loading ? "Opening Google…" : "Continue with Google"}
              </button>

              <button
                type="button"
                onClick={() => void handleGoogle(true)}
                disabled={loading}
                className="w-full min-h-[36px] text-xs font-medium text-neutral-500 dark:text-neutral-400 hover:text-[#111315] dark:hover:text-white inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Sign in with a different Google account
              </button>

              <div className="relative flex items-center py-0.5" aria-hidden="true">
                <div className="flex-1 border-t border-[#E5E7EB] dark:border-neutral-800" />
                <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                  or
                </span>
                <div className="flex-1 border-t border-[#E5E7EB] dark:border-neutral-800" />
              </div>

              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setView("signin");
                }}
                className="w-full android-btn-primary"
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Sign In with Email
              </button>

              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setView("signup");
                }}
                className="w-full min-h-[44px] text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:underline py-1"
              >
                Create a new account
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setError(null);
                setView("guest");
              }}
              className="w-full android-btn-secondary text-teal-700 dark:text-teal-400"
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              Continue as Guest
            </button>
          </div>
        ) : view === "guest" ? (
          <div className="card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setView("welcome")}
                className="min-h-[44px] px-2.5 inline-flex items-center gap-1.5 rounded-xl text-sm font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 focus-ring"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
              <h2 className="text-base font-bold text-[#0b0b0c] dark:text-white">
                Guest / Local Mode
              </h2>
              <span className="w-12" />
            </div>

            <div className="rounded-2xl bg-neutral-50 dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 p-4 space-y-2.5 text-xs text-neutral-600 dark:text-neutral-300">
              <p className="font-semibold text-sm text-[#0b0b0c] dark:text-white">
                What Guest Mode means:
              </p>
              <ul className="space-y-1.5 list-disc pl-4">
                <li>Use VocaBridge immediately without creating an account.</li>
                <li>Your profile, quick phrases, and history stay only on this phone.</li>
                <li className="flex items-start gap-1.5 list-none -ml-4 pt-1">
                  <Wifi className="h-3.5 w-3.5 text-brand-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Calling another phone still requires an active internet connection and pairing.</span>
                </li>
                <li>Cloud-synced contacts and account backup are unavailable in Guest Mode.</li>
              </ul>
            </div>

            <button
              type="button"
              onClick={() => {
                try {
                  sessionStorage.setItem("vb-auth-guest", "true");
                  localStorage.removeItem("vb-auth-guest");
                } catch {
                  // Ignore
                }
                onAuthenticated(undefined, true);
              }}
              className="w-full android-btn-primary"
            >
              Start in Guest Mode
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <form onSubmit={handleEmailAuth} className="card p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setView("welcome");
                  setError(null);
                  setMessage(null);
                }}
                className="min-h-[44px] px-2.5 inline-flex items-center gap-1.5 rounded-xl text-sm font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 focus-ring"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Back
              </button>
              <h2 className="text-base font-bold text-[#0b0b0c] dark:text-white">
                {view === "signup" ? "Create Account" : view === "forgot" ? "Reset Password" : "Sign In"}
              </h2>
              <span className="w-12" />
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Email</label>
              <div className="relative">
                <Mail className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input pl-9 text-sm py-2.5"
                />
              </div>
            </div>

            {view !== "forgot" && (
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Password</label>
                <div className="relative">
                  <Lock className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="input pl-9 text-sm py-2.5"
                  />
                </div>
              </div>
            )}

            {view === "signup" && (
              <div>
                <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-1">Confirm Password</label>
                <div className="relative">
                  <KeyRound className="h-4 w-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="input pl-9 text-sm py-2.5"
                  />
                </div>
              </div>
            )}

            {error && <p className="text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>}
            {message && <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">{message}</p>}

            <button type="submit" disabled={loading} className="w-full btn-primary py-3 justify-center text-sm">
              {loading
                ? "Please wait…"
                : view === "signup"
                ? "Create Account"
                : view === "forgot"
                ? "Send Reset Link"
                : "Sign In"}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="flex justify-between text-xs text-neutral-500 pt-1">
              {view === "signin" ? (
                <>
                  <button type="button" onClick={() => setView("forgot")} className="hover:underline">
                    Forgot password?
                  </button>
                  <button type="button" onClick={() => setView("signup")} className="hover:underline">
                    Create account
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setView("signin")} className="hover:underline">
                  Already have an account? Sign in
                </button>
              )}
            </div>
          </form>
        )}

        <p className="text-center text-xs text-neutral-400 flex items-center justify-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
          Zero-cost architecture. Passwords are never stored in localStorage.
        </p>
      </div>

      {showExitConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="welcome-exit-title"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#111215] border border-neutral-200 dark:border-neutral-800 p-6 shadow-2xl space-y-4">
            <h2 id="welcome-exit-title" className="text-lg font-bold text-[#0b0b0c] dark:text-white">
              Exit VocaBridge?
            </h2>
            <p className="text-sm text-neutral-600 dark:text-neutral-300">
              Do you want to close the app or stay on the welcome screen?
            </p>
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 min-h-[48px] btn-secondary justify-center text-sm font-semibold"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowExitConfirm(false);
                  const win = window as unknown as { VocaBridgeApp?: { exitApp: () => void } };
                  win.VocaBridgeApp?.exitApp();
                }}
                className="flex-1 min-h-[48px] btn-danger justify-center text-sm font-semibold"
              >
                Exit App
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
