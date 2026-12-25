"use client";

import Link from "next/link";
import { SmoothAnchorLink } from "@/components/SmoothAnchorLink";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useTheme } from "@/components/ThemeProvider";
import { Sun, Moon, Menu, X } from "lucide-react";
import { useState } from "react";

const NAV_LINKS = [
  { href: "/#how-it-works", label: "How it works" },
  { href: "/#features",     label: "Features" },
  { href: "/#faq",          label: "FAQ" },
];

export function Navbar() {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);

  // Keep /app and /app/settings as a pure standalone app UI without website navigation
  if (pathname.startsWith("/app")) return null;

  return (
    <header className="sticky top-0 z-50 h-[65px] bg-[#F6F6F2]/85 dark:bg-black/80 backdrop-blur-md border-b border-[#141412]/12 dark:border-[#F0F1E9]/10">
      <nav
        className="container-max h-full flex items-center justify-between gap-4"
        aria-label="Main navigation"
      >
        {/* Left Brand */}
        <SmoothAnchorLink
          href="/"
          className="flex items-center gap-2.5 text-[16px] font-medium text-[#141412] dark:text-[#F0F1E9] tracking-tight focus-ring shrink-0"
          aria-label="VocaBridge home"
        >
          <Image
            src="/icons/logo.png"
            alt=""
            width={24}
            height={24}
            className="shrink-0"
            priority
          />
          <span>VocaBridge</span>
        </SmoothAnchorLink>

        {/* Center Links */}
        <ul className="hidden md:flex items-center gap-7" role="list">
          {NAV_LINKS.map(({ href, label }) => (
            <li key={href}>
              <SmoothAnchorLink
                href={href}
                className="text-[14px] text-[#5C5C54] dark:text-[#A0A196] hover:text-[#141412] dark:hover:text-[#F0F1E9] transition-colors focus-ring whitespace-nowrap"
              >
                {label}
              </SmoothAnchorLink>
            </li>
          ))}
        </ul>

        {/* Right Controls */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggle}
            className="h-9 w-9 inline-flex items-center justify-center border border-[#141412]/20 dark:border-[#46463E] text-[#141412] dark:text-[#F0F1E9] hover:bg-[#141412]/5 dark:hover:bg-white/5 transition-colors focus-ring"
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <Link
            href="/login"
            className="hidden md:inline-flex items-center text-[14px] text-[#5C5C54] dark:text-[#A0A196] hover:text-[#141412] dark:hover:text-[#F0F1E9] transition-colors focus-ring px-1"
          >
            Log in
          </Link>

          <Link
            href="/app"
            className="tesser-btn-primary hidden sm:inline-flex h-10 px-4 text-[14px]"
          >
            Open App
          </Link>

          <button
            type="button"
            className="inline-flex md:hidden items-center justify-center h-9 w-9 text-[#141412] dark:text-[#F0F1E9] border border-[#141412]/25 dark:border-[#46463E]"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
          >
            {menuOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </nav>

      {/* Mobile menu */}
      {menuOpen && (
        <div
          id="mobile-menu"
          className="md:hidden border-b border-[#141412]/15 dark:border-[#F0F1E9]/15 bg-[#F6F6F2]/95 dark:bg-black/95 backdrop-blur"
        >
          <ul className="container-max py-4 flex flex-col gap-3" role="list">
            {NAV_LINKS.map(({ href, label }) => (
              <li key={href}>
                <SmoothAnchorLink
                  href={href}
                  onNavigate={() => setMenuOpen(false)}
                  onClick={() => setMenuOpen(false)}
                  className="block py-1.5 text-[15px] text-[#5C5C54] dark:text-[#A0A196] hover:text-[#141412] dark:hover:text-[#F0F1E9]"
                >
                  {label}
                </SmoothAnchorLink>
              </li>
            ))}
            <li className="pt-2 flex flex-col gap-2 border-t border-[#141412]/10 dark:border-[#F0F1E9]/10">
              <Link
                href="/login"
                className="tesser-btn-secondary h-10 w-full text-[14px]"
                onClick={() => setMenuOpen(false)}
              >
                Log in
              </Link>
              <Link
                href="/app"
                className="tesser-btn-primary h-10 w-full text-[14px]"
                onClick={() => setMenuOpen(false)}
              >
                Open App
              </Link>
            </li>
          </ul>
        </div>
      )}
    </header>
  );
}
