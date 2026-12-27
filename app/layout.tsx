import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { AppShell } from "@/components/AppShell";
import "./theme.css";
import "./globals.css";
import "./study.css";

// Open-licence fonts served from our own origin, close to Sarvam's Matter and Season Mix.
const sans = localFont({ src: "./fonts/figtree.woff2", variable: "--font-sans", weight: "300 900", display: "swap" });
const serif = localFont({ src: "./fonts/source-serif-display.woff2", variable: "--font-serif", weight: "300 600",
  display: "swap", adjustFontFallback: "Times New Roman" });

export const metadata: Metadata = {
  title: "Yaad",
  description: "Read a page or a paper, and actually remember it.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fcfcfc" },
    { media: "(prefers-color-scheme: dark)", color: "#121212" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head>
        <script>{`try{const theme=localStorage.getItem("yaad-theme");if(theme==="day"||theme==="night")document.documentElement.dataset.theme=theme}catch{ /* CSS follows the system */ }`}</script>
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
