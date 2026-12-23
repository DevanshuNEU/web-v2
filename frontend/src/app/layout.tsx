/**
 * Root Layout
 * 
 * App-wide providers and configuration:
 * - PostHog analytics
 * - Vercel analytics
 * - Theme provider
 * - Toast notifications
 */

import type { Metadata, Viewport } from "next";
import { Mona_Sans, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { PostHogProvider } from "@/components/providers/PostHogProvider";
import { Toaster } from "@/components/ui/sonner";
import { Analytics } from "@vercel/analytics/react";
import { SITE_URL, SITE_DESCRIPTION, HOME_TITLE, ROLE_LINE } from "@/lib/site";
import { THEME_BOOT_SCRIPT } from "@/lib/themeBoot";

// One family for everything: Mona Sans, self-hosted by next/font. The variable
// file carries the width axis, so the display face (.font-display, the
// editorial heads) is the same file drawn wide at 112% and weight 560. It is
// the only font preloaded on every page.
const monaSans = Mona_Sans({
  variable: "--font-ui",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
  preload: true,
});

// Monospace appears only in Terminal and code, so it is not preloaded.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

// viewport-fit=cover lets env(safe-area-inset-*) resolve on phones, so the
// pt-safe / pb-safe utilities clear the notch and home indicator. themeColor
// tints the browser chrome to match each theme's background. Zoom stays on.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    // The top edge of the Zakim wallpaper in each theme (phone crop), so the
    // browser chrome runs into the sky without a seam.
    { media: '(prefers-color-scheme: dark)', color: '#0f1a1d' },
    { media: '(prefers-color-scheme: light)', color: '#bccad0' },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: HOME_TITLE,
    template: '%s | Devanshu Chicholikar'
  },
  description: SITE_DESCRIPTION,
  keywords: [
    'Devanshu Chicholikar',
    'MCP',
    'Model Context Protocol',
    'RAG',
    'Retrieval-Augmented Generation',
    'Software Engineer',
    'AI Engineer',
    'Full-Stack Engineer',
    'Backend Engineer',
    'AI dev tools',
    'MCP server',
    'code intelligence',
    'hybrid retrieval',
    'OpenCodeIntel',
    'Saar',
    'LLM tooling',
    'AI agents',
    'Forward Deployed Engineer',
    'LLM-as-a-judge',
    'LLM evals',
    'voice agents',
    'Overhear',
    'Boston Software Engineer',
    'Boston AI Engineer',
    'Northeastern University'
  ],
  authors: [{ name: 'Devanshu Chicholikar' }],
  creator: 'Devanshu Chicholikar',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    title: HOME_TITLE,
    description: `${ROLE_LINE} in Boston, MA. Ships AI to production: MCP servers, RAG, evals and voice agents. Built OpenCodeIntel (code search for AI coding agents) and Overhear (QA for voice agents).`,
    siteName: 'Devanshu Chicholikar',
    // Images come from the opengraph-image.tsx file next to each route.
  },
  // Title, description and image fall back to the per-page Open Graph tags.
  twitter: {
    card: 'summary_large_image',
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: the boot script sets class and data-palette
    // on <html> before React hydrates.
    <html lang="en" className={`${monaSans.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <meta name="google-site-verification" content="F3zO-86yLvebJBNNSRX5vrSEOmQrQVsvZ3Dx5NEJXkI" />
      </head>
      <body className="antialiased">
        <PostHogProvider>
          <ThemeProvider>
            {children}
            <Toaster />
          </ThemeProvider>
        </PostHogProvider>

        <Analytics />
      </body>
    </html>
  );
}
