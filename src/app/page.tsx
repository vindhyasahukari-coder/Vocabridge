import type { Metadata } from "next";
import Link from "next/link";
import { SmoothAnchorLink } from "@/components/SmoothAnchorLink";
import { TesserMosaicWalker } from "@/components/TesserMosaicWalker";
import { ArrowRight, Check, Minus, Plus, ShieldCheck } from "lucide-react";
import { FEATURE_GROUPS } from "@/lib/content";

export const metadata: Metadata = {
  title: "VocaBridge — Your thoughts. Your voice. Your call.",
  description:
    "AI voice layer for accessible live calls, captions, video gestures, direct messages, and multilingual communication in English, Telugu, and Hindi.",
};

const HOW_STEPS = [
  {
    num: "01",
    title: "Pair two devices or open Speaker Mode",
    body: "Scan a QR code, enter a 6-character code, or speak face-to-face with zero account in Guest Mode.",
  },
  {
    num: "02",
    title: "Type shorthand, tap pictures, or sign",
    body: "Write a short fragment, pick a Picture Board card, or use the on-device 8-sign gesture prototype on video.",
  },
  {
    num: "03",
    title: "IntentLock protects your meaning",
    body: "Expands your words in your chosen tone while protecting negations, dates, times, and key actions.",
  },
  {
    num: "04",
    title: "Confirm & speak live with captions",
    body: "Review every word first. Audio streams over WebRTC while incoming speech translates into live captions.",
  },
];

const COMPARISON = [
  { label: "Natural voice output",              tts: false, aac: false, relay: true,  vb: true },
  { label: "Intent-protected shorthand expand", tts: false, aac: false, relay: false, vb: true },
  { label: "Live multilingual captions",        tts: false, aac: false, relay: false, vb: true },
  { label: "Direct text chat without calling",  tts: false, aac: false, relay: false, vb: true },
  { label: "No human intermediary required",    tts: true,  aac: true,  relay: false, vb: true },
  { label: "Works offline in Guest Mode",       tts: true,  aac: true,  relay: false, vb: true },
];

const FAQS = [
  {
    q: "Do I need a second person on a call to use VocaBridge?",
    a: "No. Call Studio works immediately in Speaker Mode for face-to-face conversations, or you can pair two phones or a laptop and phone for live calls, video, captions, and messages.",
  },
  {
    q: "Does VocaBridge work without API keys or a backend?",
    a: "Yes. Guest / Local Mode uses the built-in Smart Offline shorthand expander, IntentLock, Picture Board, Quick Phrases, and native device speech synthesis/recognition.",
  },
  {
    q: "Will the AI ever speak something I didn't approve?",
    a: "Never by default. Expanded sentences appear in an editable confirmation box so you can review or change every word before pressing Speak.",
  },
  {
    q: "Can two devices message each other without starting a call?",
    a: "Yes. Once two devices are paired, they can send and receive direct text messages with live notification banners, unread badges, and chime alerts.",
  },
  {
    q: "How do multilingual captions work?",
    a: "Speakers choose English, Telugu, or Hindi. Receivers can display incoming captions in Original, English, Telugu, or Hindi with instant offline phrase translation and online fallback.",
  },
  {
    q: "Does VocaBridge include video calls with gestures?",
    a: "Yes. Inside Live Call, tap Video to share a live camera stream with captions underneath. The nonspeaking side includes an on-device MediaPipe 8-sign gesture prototype with confirm-before-send.",
  },
];

export default function HomePage() {
  return (
    <div className="tesser-surface min-h-screen transition-colors duration-200">
      {/* ── Hero (Tesser.sh architectural grid + Light/Dark + walking human figure animation) ── */}
      <section className="pt-20 sm:pt-28 border-b border-[#141412]/12 dark:border-[#F0F1E9]/12" aria-labelledby="hero-heading">
        <div className="container-max text-center">
          <div className="inline-flex items-center gap-2 border border-[#141412]/15 dark:border-[#F0F1E9]/15 px-3 py-1 text-[12px] text-[#5C5C54] dark:text-[#A0A196] mb-8">
            <span className="h-1.5 w-1.5 bg-[#141412] dark:bg-[#F5FBC3]" aria-hidden="true" />
            <span>Web &amp; Android APK · English, Telugu &amp; Hindi</span>
          </div>

          <h1
            id="hero-heading"
            className="mx-auto max-w-4xl text-[38px] sm:text-[56px] font-normal leading-[1.12] tracking-[-0.045em] text-[#141412] dark:text-[#F0F1E9] mb-5"
          >
            Your thoughts. Your voice. Your call.
          </h1>

          <p className="mx-auto max-w-xl text-[15px] sm:text-[16px] text-[#5C5C54] dark:text-[#A0A196] leading-relaxed mb-9">
            Type shorthand, tap picture cards, or sign on live video. IntentLock preserves your exact meaning, lets you review every word, and speaks it live across two devices.
          </p>

          <div className="flex flex-col sm:flex-row justify-center items-stretch sm:items-center gap-3 max-w-md sm:max-w-none mx-auto">
            <Link href="/app" className="tesser-btn-primary h-[46px] px-7">
              <span>Open Call Studio</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <SmoothAnchorLink href="/#how-it-works" className="tesser-btn-secondary h-[46px] px-7">
              How it works
            </SmoothAnchorLink>
          </div>

          {/* Tesser-style command / shorthand preview strip */}
          <div className="mt-5 mx-auto max-w-lg border border-[#141412]/15 dark:border-[#F0F1E9]/14 bg-white dark:bg-[#0a0a09] px-4 py-3 flex items-center justify-between gap-3 text-left font-mono text-[12.5px]">
            <div className="truncate">
              <span className="text-[#141412] dark:text-[#F5FBC3] font-semibold mr-2">&gt;</span>
              <span className="text-[#141412] dark:text-[#F0F1E9]">appt tmrw 5 dr rao cancel</span>
            </div>
            <span className="text-[#5C5C54] dark:text-[#A0A196] text-[11px] shrink-0">IntentLock → confirm</span>
          </div>

          <p className="mt-4 text-[12.5px] text-[#5C5C54] dark:text-[#A0A196]">
            Works offline in Guest Mode · Optional Supabase, Claude &amp; ElevenLabs
          </p>
        </div>

        <TesserMosaicWalker />
      </section>

      {/* ── Architectural Split Panel ─────────────────────────────────────── */}
      <section id="setup" className="py-24 scroll-mt-16" aria-labelledby="setup-heading">
        <div className="container-max">
          <div className="max-w-xl mb-12">
            <h2 id="setup-heading" className="text-[32px] sm:text-[40px] font-normal tracking-[-0.04em] leading-[1.15] text-[#141412] dark:text-[#F0F1E9]">
              Built for both sides of the conversation
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 border border-[#141412]/14 dark:border-[#F0F1E9]/14">
            <div className="p-8 sm:p-10 border-b lg:border-b-0 lg:border-r border-[#141412]/14 dark:border-[#F0F1E9]/14 space-y-6">
              <div>
                <h3 className="text-[20px] font-normal text-[#141412] dark:text-[#F0F1E9] mb-2">
                  One APK for two devices
                </h3>
                <p className="text-[14px] text-[#5C5C54] dark:text-[#A0A196] leading-relaxed">
                  Install the same VocaBridge Android app on two phones, or pair a laptop and a phone. Choose Text &amp; Pictures, Speak &amp; Listen, or Combined Mode anytime.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-y-3 gap-x-6 pt-2 text-[13.5px] text-[#141412] dark:text-[#F0F1E9]/90 font-mono">
                <span>English (en-IN)</span>
                <span>WebRTC Audio</span>
                <span>తెలుగు (te-IN)</span>
                <span>Live Video</span>
                <span>हिन्दी (hi-IN)</span>
                <span>Direct Messages</span>
                <span>Picture Board</span>
                <span>QR Pairing</span>
              </div>
            </div>

            <div className="p-8 sm:p-10 bg-white dark:bg-[#080807] space-y-6">
              <div>
                <h3 className="text-[20px] font-normal text-[#141412] dark:text-[#F0F1E9] mb-2">
                  Local-first or cloud-connected
                </h3>
                <p className="text-[14px] text-[#5C5C54] dark:text-[#A0A196] leading-relaxed">
                  Start immediately in <code className="font-semibold text-[#141412] dark:text-[#F5FBC3] font-mono text-[13px]">Guest Mode</code> with no account or server. Connect <code className="font-semibold text-[#141412] dark:text-[#F5FBC3] font-mono text-[13px]">Supabase</code> for Google/Email login and cloud sync across distant locations, plus optional Claude and ElevenLabs APIs.
                </p>
              </div>
              <div className="border border-[#141412]/12 dark:border-[#F0F1E9]/12 bg-[#F6F6F2] dark:bg-black/40 p-4 font-mono text-[12px] space-y-1.5 text-[#5C5C54] dark:text-[#A0A196]">
                <p><span className="font-semibold text-[#141412] dark:text-[#F5FBC3]">mode:</span> local-guest | supabase-auth</p>
                <p><span className="font-semibold text-[#141412] dark:text-[#F5FBC3]">relay:</span> webrtc-audio + video + data-channel</p>
                <p><span className="font-semibold text-[#141412] dark:text-[#F5FBC3]">safety:</span> confirm-before-speak · 15m token TTL</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── How It Works ──────────────────────────────────────────────────── */}
      <section id="how-it-works" className="py-24 border-t border-[#141412]/10 dark:border-[#F0F1E9]/10 scroll-mt-16" aria-labelledby="how-heading">
        <div className="container-max">
          <h2 id="how-heading" className="text-[32px] sm:text-[40px] font-normal tracking-[-0.04em] leading-[1.15] text-[#141412] dark:text-[#F0F1E9] mb-12">
            Start communicating in less than a minute
          </h2>

          <div className="grid grid-cols-1 lg:grid-cols-12 border border-[#141412]/14 dark:border-[#F0F1E9]/14">
            <div className="lg:col-span-6 divide-y divide-[#141412]/14 dark:divide-[#F0F1E9]/14 border-b lg:border-b-0 lg:border-r border-[#141412]/14 dark:border-[#F0F1E9]/14">
              {HOW_STEPS.map((step) => (
                <div key={step.num} className="p-6 sm:p-7 flex gap-5">
                  <span className="font-mono text-[12px] font-semibold text-[#141412] dark:text-[#F5FBC3] pt-1 shrink-0">{step.num}</span>
                  <div>
                    <h3 className="text-[16px] font-normal text-[#141412] dark:text-[#F0F1E9] mb-1.5">{step.title}</h3>
                    <p className="text-[13.5px] text-[#5C5C54] dark:text-[#A0A196] leading-relaxed">{step.body}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-6 bg-[#141412] dark:bg-[#070706] text-[#F0F1E9] flex flex-col">
              <div className="flex items-center gap-2 px-5 py-3 border-b border-[#F0F1E9]/12 text-[12px] font-mono text-[#A0A196]">
                <span className="h-2.5 w-2.5 bg-[#46463E]" />
                <span className="h-2.5 w-2.5 bg-[#46463E]" />
                <span className="h-2.5 w-2.5 bg-[#F5FBC3]" />
                <span className="ml-2">~/vocabridge · live relay</span>
              </div>
              <div className="p-6 sm:p-8 font-mono text-[13px] space-y-5 flex-1">
                <div>
                  <p className="text-[#A0A196] text-[11px] uppercase tracking-wider mb-1">incoming caption (te-IN → hi)</p>
                  <p className="text-[#F0F1E9]">“आप कैसे हैं?”</p>
                  <p className="text-[#A0A196] text-[11.5px] mt-1">Original: “మీరు ఎలా ఉన్నారు?”</p>
                </div>
                <div className="border-t border-[#F0F1E9]/10 pt-4">
                  <p className="text-[#A0A196] text-[11px] uppercase tracking-wider mb-1">your shorthand</p>
                  <p className="text-[#F5FBC3]">$ appt tmrw 5 dr rao cancel</p>
                </div>
                <div className="border-t border-[#F0F1E9]/10 pt-4">
                  <p className="text-[#A0A196] text-[11px] uppercase tracking-wider mb-1">intentlock · confirm before speak</p>
                  <p className="text-[#F0F1E9]">
                    “I need to cancel my appointment with Dr. Rao tomorrow at 5 PM.”
                  </p>
                  <p className="text-[#A0A196] text-[11.5px] mt-2">
                    status: awaiting user approval · 0 bytes recorded
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Complete Feature Showcase (6 groups in crisp hairline grids) ──── */}
      <section id="features" className="py-24 border-t border-[#141412]/10 dark:border-[#F0F1E9]/10 scroll-mt-16" aria-labelledby="features-heading">
        <div className="container-max space-y-14">
          <div className="max-w-2xl">
            <h2 id="features-heading" className="text-[32px] sm:text-[40px] font-normal tracking-[-0.04em] leading-[1.15] text-[#141412] dark:text-[#F0F1E9] mb-3">
              Flexible by design
            </h2>
            <p className="text-[15px] text-[#5C5C54] dark:text-[#A0A196] leading-relaxed">
              Every capability currently in VocaBridge — organized clearly with zero hidden disclaimers.
            </p>
          </div>

          <div className="space-y-12">
            {FEATURE_GROUPS.map((group) => (
              <div key={group.id}>
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 pb-4 border-b border-[#141412]/14 dark:border-[#F0F1E9]/14">
                  <h3 className="text-[20px] font-normal text-[#141412] dark:text-[#F0F1E9]">{group.title}</h3>
                  <p className="text-[13px] text-[#5C5C54] dark:text-[#A0A196]">{group.subtitle}</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-l border-[#141412]/14 dark:border-[#F0F1E9]/14">
                  {group.items.map((item) => (
                    <div
                      key={item.title}
                      className="p-6 border-r border-b border-[#141412]/14 dark:border-[#F0F1E9]/14 hover:bg-white dark:hover:bg-[#0d0d0b] transition-colors space-y-2"
                    >
                      <h4 className="text-[15px] font-medium text-[#141412] dark:text-[#F0F1E9]">{item.title}</h4>
                      <p className="text-[13px] text-[#5C5C54] dark:text-[#A0A196] leading-relaxed">{item.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Comparison Table ──────────────────────────────────────────────── */}
      <section id="compare" className="py-24 border-t border-[#141412]/10 dark:border-[#F0F1E9]/10 scroll-mt-16" aria-labelledby="compare-heading">
        <div className="container-max">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-4">
              <h2 id="compare-heading" className="text-[32px] sm:text-[40px] font-normal tracking-[-0.04em] leading-[1.15] text-[#141412] dark:text-[#F0F1E9]">
                How VocaBridge compares
              </h2>
              <p className="text-[14.5px] text-[#5C5C54] dark:text-[#A0A196] leading-relaxed">
                Most tools only handle one half of a conversation — either robotic text-to-speech or one-way captions. VocaBridge bridges speaking, listening, video gestures, and direct messaging into one flow.
              </p>
            </div>

            <div className="lg:col-span-7 overflow-x-auto">
              <table className="w-full text-[13.5px] border-collapse">
                <thead>
                  <tr className="border-b border-[#141412]/14 dark:border-[#F0F1E9]/14">
                    <th className="py-4 pr-4 text-left font-normal text-[#5C5C54] dark:text-[#A0A196]">Capability</th>
                    <th className="py-4 px-3 text-center font-normal text-[#5C5C54] dark:text-[#A0A196]">TTS App</th>
                    <th className="py-4 px-3 text-center font-normal text-[#5C5C54] dark:text-[#A0A196]">AAC</th>
                    <th className="py-4 px-3 text-center font-normal text-[#5C5C54] dark:text-[#A0A196]">Relay</th>
                    <th className="py-4 px-4 text-center font-medium text-[#141412] dark:text-[#F0F1E9] bg-[#E7EE96]/35 dark:bg-[#141412] border-t-2 border-[#141412] dark:border-[#F5FBC3]">
                      VocaBridge
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#141412]/10 dark:divide-[#F0F1E9]/10">
                  {COMPARISON.map((row) => (
                    <tr key={row.label}>
                      <td className="py-4 pr-4 text-[#141412] dark:text-[#F0F1E9]">{row.label}</td>
                      <td className="py-4 px-3 text-center">{row.tts ? <Check className="h-4 w-4 mx-auto text-[#5C5C54] dark:text-[#A0A196]" /> : <Minus className="h-4 w-4 mx-auto text-[#141412]/25 dark:text-[#46463E]" />}</td>
                      <td className="py-4 px-3 text-center">{row.aac ? <Check className="h-4 w-4 mx-auto text-[#5C5C54] dark:text-[#A0A196]" /> : <Minus className="h-4 w-4 mx-auto text-[#141412]/25 dark:text-[#46463E]" />}</td>
                      <td className="py-4 px-3 text-center">{row.relay ? <Check className="h-4 w-4 mx-auto text-[#5C5C54] dark:text-[#A0A196]" /> : <Minus className="h-4 w-4 mx-auto text-[#141412]/25 dark:text-[#46463E]" />}</td>
                      <td className="py-4 px-4 text-center bg-[#E7EE96]/35 dark:bg-[#141412]">
                        <Check className="h-4 w-4 mx-auto text-[#141412] dark:text-[#F5FBC3]" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ── Trust & Privacy ───────────────────────────────────────────────── */}
      <section id="trust" className="py-24 border-t border-[#141412]/10 dark:border-[#F0F1E9]/10 scroll-mt-16" aria-labelledby="trust-heading">
        <div className="container-max">
          <h2 id="trust-heading" className="text-[32px] sm:text-[40px] font-normal tracking-[-0.04em] leading-[1.15] text-[#141412] dark:text-[#F0F1E9] mb-10">
            Trust and privacy by design
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 border border-[#141412]/14 dark:border-[#F0F1E9]/14 divide-y md:divide-y-0 md:divide-x divide-[#141412]/14 dark:divide-[#F0F1E9]/14">
            {[
              { title: "Confirm before speak", text: "Audio never plays until you review the text and tap Speak." },
              { title: "No default recording", text: "Call audio and transcripts are never recorded on servers by default." },
              { title: "Callee disclosure", text: "Callees see a clear notice that an AI voice assistant is in use." },
              { title: "Token security", text: "15-minute expiring session tokens rotate automatically on disconnect." },
            ].map((item) => (
              <div key={item.title} className="p-6 space-y-2.5">
                <ShieldCheck className="h-4 w-4 text-[#141412] dark:text-[#F5FBC3]" aria-hidden="true" />
                <h3 className="text-[15px] font-medium text-[#141412] dark:text-[#F0F1E9]">{item.title}</h3>
                <p className="text-[13px] text-[#5C5C54] dark:text-[#A0A196] leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────────────────────────── */}
      <section id="faq" className="py-24 border-t border-[#141412]/10 dark:border-[#F0F1E9]/10 scroll-mt-16" aria-labelledby="faq-heading">
        <div className="container-max">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-5">
              <h2 id="faq-heading" className="text-[32px] sm:text-[40px] font-normal tracking-[-0.04em] leading-[1.15] text-[#141412] dark:text-[#F0F1E9]">
                Frequently asked questions
              </h2>
            </div>
            <div className="lg:col-span-7 divide-y divide-[#141412]/14 dark:divide-[#F0F1E9]/14 border-y border-[#141412]/14 dark:border-[#F0F1E9]/14">
              {FAQS.map((item) => (
                <details key={item.q} className="group py-5">
                  <summary className="flex items-center justify-between gap-4 cursor-pointer list-none text-[16px] text-[#141412] dark:text-[#F0F1E9]">
                    <span>{item.q}</span>
                    <Plus className="h-4 w-4 text-[#5C5C54] dark:text-[#A0A196] shrink-0 transition-transform duration-200 group-open:rotate-45" aria-hidden="true" />
                  </summary>
                  <p className="mt-3 text-[14px] text-[#5C5C54] dark:text-[#A0A196] leading-relaxed pr-8">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── Bottom Get Started Band ───────────────────────────────────────── */}
      <section className="py-28 border-t border-[#141412]/10 dark:border-[#F0F1E9]/10 overflow-hidden" aria-labelledby="cta-heading">
        <div className="container-max grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-5">
            <h2 id="cta-heading" className="text-[36px] sm:text-[44px] font-normal tracking-[-0.04em] leading-[1.12] text-[#141412] dark:text-[#F0F1E9]">
              Get started
            </h2>
            <p className="text-[15px] text-[#5C5C54] dark:text-[#A0A196] max-w-md leading-relaxed">
              Open Call Studio in your browser or install the Android APK on two phones to start communicating live.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 pt-2 max-w-md">
              <Link href="/app" className="tesser-btn-primary h-[46px] px-7 flex-1">
                <span>Open Call Studio</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link href="/login" className="tesser-btn-secondary h-[46px] px-7 flex-1">
                Log in
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 flex items-end justify-center gap-2.5 h-[180px]" aria-hidden="true">
            {[
              { h: "h-16", accent: false },
              { h: "h-28", accent: false },
              { h: "h-36", accent: true },
              { h: "h-44", accent: true },
              { h: "h-36", accent: true },
              { h: "h-28", accent: false },
              { h: "h-16", accent: false },
            ].map((bar, i) => (
              <div
                key={i}
                className={`${bar.h} flex-1 max-w-[36px] ${
                  bar.accent
                    ? "tesser-tile-accent shadow-[0_0_28px_rgba(245,251,195,0.22)] animate-pulse motion-reduce:animate-none"
                    : i % 2 === 0
                    ? "tesser-tile"
                    : "tesser-tile-dim"
                }`}
                style={{ animationDelay: `${i * 150}ms` }}
              />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
