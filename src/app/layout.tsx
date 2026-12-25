import type { Metadata } from "next";
import { Inter, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ThemeProvider } from "@/components/ThemeProvider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://vocabridge.app"),
  manifest: "/manifest.webmanifest",
  title: {
    default: "VocaBridge — Every conversation deserves a voice.",
    template: "%s | VocaBridge",
  },
  description:
    "VocaBridge is an AI communication layer for people with speech disabilities. Type a fragment; IntentLock preserves your meaning; Live Relay delivers your voice.",
  keywords: ["speech disability", "AAC", "voice assistant", "accessibility", "AI communication", "VocaBridge"],
  authors: [{ name: "VocaBridge" }],
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "VocaBridge",
  },
  openGraph: {
    title: "VocaBridge — Every conversation deserves a voice.",
    description:
      "An AI voice layer so people with speech disabilities can make live calls without a human intermediary.",
    type: "website",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: "VocaBridge",
    description: "AI communication layer for speech disabilities.",
  },
};

export const viewport = {
  themeColor: "#0b0b0c",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var p=localStorage.getItem('vb-theme')||'light';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');else document.documentElement.classList.remove('dark');}catch(e){}})();",
          }}
        />
      </head>
      <body className={`${inter.variable} ${instrumentSerif.variable} ${jetbrainsMono.variable} font-sans antialiased`}>
        <ThemeProvider>
          <a href="#main-content" className="skip-to-content">
            Skip to main content
          </a>
          <Navbar />
          <main id="main-content" className="min-h-[calc(100dvh-4rem)]">
            {children}
          </main>
          <Footer />
        </ThemeProvider>
      </body>
    </html>
  );
}
