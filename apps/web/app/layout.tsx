import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import "./globals.css";

// Fonts are self-hosted (@fontsource packages and app/fonts), never fetched from a CDN or at
// build time, which keeps offline mode and offline Docker builds working.
const display = localFont({
  src: [{ path: "./fonts/GeneralSans-Bold.woff2", weight: "700", style: "normal" }],
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "NAWA.AI",
  description: "Self-hosted Enterprise Intelligence & Automation Platform",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`h-full antialiased ${display.variable}`}>
      <body className="min-h-full flex flex-col">
        <Suspense fallback={<p className="p-8 text-sm text-muted">Loading...</p>}>{children}</Suspense>
      </body>
    </html>
  );
}
