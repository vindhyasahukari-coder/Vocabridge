"use client";

import Link from "next/link";
import { SmoothAnchorLink } from "@/components/SmoothAnchorLink";
import Image from "next/image";
import { usePathname } from "next/navigation";

function FooterLink({ href, label }: { href: string; label: string }) {
  return (
    <SmoothAnchorLink
      href={href}
      className="text-[13.5px] text-[#5C5C54] dark:text-[#A0A196] hover:text-[#141412] dark:hover:text-[#F0F1E9] transition-colors py-0.5 inline-block"
    >
      {label}
    </SmoothAnchorLink>
  );
}

export function Footer() {
  const pathname = usePathname();
  if (pathname?.startsWith("/app") || pathname?.startsWith("/login")) return null;

  return (
    <footer className="tesser-surface border-t border-[#141412]/12 dark:border-[#F0F1E9]/12">
      <div className="container-max py-14 grid grid-cols-2 md:grid-cols-6 gap-x-8 gap-y-10">
        <div className="col-span-2 space-y-4">
          <SmoothAnchorLink
            href="/"
            aria-label="VocaBridge home"
            className="inline-flex items-center gap-2.5 text-[16px] font-medium text-[#141412] dark:text-[#F0F1E9]"
          >
            <Image src="/icons/logo.png" alt="" width={24} height={24} />
            <span>VocaBridge</span>
          </SmoothAnchorLink>
          <p className="text-[13px] text-[#5C5C54] dark:text-[#A0A196] max-w-xs leading-relaxed">
            AI voice layer for accessible live calls, captions, messages, and multilingual communication.
          </p>
          <a
            href="mailto:hello@vocabridge.app"
            className="inline-block text-[13px] text-[#141412] dark:text-[#F0F1E9]/80 hover:underline border border-[#141412]/25 dark:border-[#46463E] px-3 py-1.5"
          >
            hello@vocabridge.app
          </a>
        </div>

        <nav aria-label="Product">
          <h2 className="text-[13px] font-medium text-[#141412] dark:text-[#F0F1E9] mb-3">Product</h2>
          <ul className="flex flex-col gap-1.5" role="list">
            <li><FooterLink href="/#how-it-works" label="How it works" /></li>
            <li><FooterLink href="/#features" label="Features" /></li>
            <li><FooterLink href="/#compare" label="Comparison" /></li>
            <li><Link href="/app" className="text-[13.5px] text-[#5C5C54] dark:text-[#A0A196] hover:text-[#141412] dark:hover:text-[#F0F1E9] py-0.5 inline-block">Call Studio</Link></li>
          </ul>
        </nav>

        <nav aria-label="Use cases">
          <h2 className="text-[13px] font-medium text-[#141412] dark:text-[#F0F1E9] mb-3">Use cases</h2>
          <ul className="flex flex-col gap-1.5" role="list">
            <li><FooterLink href="/#features" label="Live video & captions" /></li>
            <li><FooterLink href="/#features" label="Picture Board" /></li>
            <li><FooterLink href="/#features" label="Direct Messages" /></li>
            <li><FooterLink href="/#features" label="English, Telugu, Hindi" /></li>
          </ul>
        </nav>

        <nav aria-label="Modes">
          <h2 className="text-[13px] font-medium text-[#141412] dark:text-[#F0F1E9] mb-3">Modes</h2>
          <ul className="flex flex-col gap-1.5" role="list">
            <li><FooterLink href="/#setup" label="Guest / Local Mode" /></li>
            <li><FooterLink href="/#setup" label="Supabase Backend" /></li>
            <li><FooterLink href="/#setup" label="Android APK" /></li>
            <li><Link href="/login" className="text-[13.5px] text-[#5C5C54] dark:text-[#A0A196] hover:text-[#141412] dark:hover:text-[#F0F1E9] py-0.5 inline-block">Log in</Link></li>
          </ul>
        </nav>

        <nav aria-label="Safety">
          <h2 className="text-[13px] font-medium text-[#141412] dark:text-[#F0F1E9] mb-3">Safety</h2>
          <ul className="flex flex-col gap-1.5" role="list">
            <li><FooterLink href="/#trust" label="Confirm before speak" /></li>
            <li><FooterLink href="/#trust" label="No default recording" /></li>
            <li><FooterLink href="/#trust" label="Callee disclosure" /></li>
            <li><FooterLink href="/#faq" label="FAQ" /></li>
          </ul>
        </nav>
      </div>

      {/* Oversized modern architectural wordmark with shimmer + vertical fade */}
      <div className="select-none pointer-events-none overflow-hidden border-t border-[#141412]/10 dark:border-[#F0F1E9]/10 pt-6 sm:pt-10" aria-hidden="true">
        <p className="vb-footer-wordmark w-full text-center font-medium uppercase leading-[0.82] tracking-[-0.06em] text-[clamp(3.6rem,15.5vw,16rem)] -mb-[0.06em] whitespace-nowrap">
          VocaBridge
        </p>
      </div>

      <div className="border-t border-[#141412]/10 dark:border-[#F0F1E9]/10">
        <div className="container-max py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12.5px] text-[#5C5C54] dark:text-[#A0A196]">
          <p>© {new Date().getFullYear()} VocaBridge. All rights reserved.</p>
          <p>Your thoughts. Your voice. Your call.</p>
        </div>
      </div>
    </footer>
  );
}
