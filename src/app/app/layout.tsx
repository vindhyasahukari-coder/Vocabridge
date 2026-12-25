/**
 * /app/app/layout.tsx
 * The /app section has no footer/navbar height constraints — full-screen call UI.
 * (Navbar is from root layout; footer is hidden for /app routes.)
 */
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "VocaBridge — Call",
  description: "Live AI-assisted voice call for people with speech disabilities.",
};

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-dvh bg-white dark:bg-[#0b0b0c]">
      {children}
    </div>
  );
}
