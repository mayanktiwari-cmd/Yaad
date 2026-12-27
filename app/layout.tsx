import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/AppShell";
import "./globals.css";
import "./study.css";

export const metadata: Metadata = {
  title: "Yaad",
  description: "Read a page or a paper, and actually remember it.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script>{`try{const theme=localStorage.getItem("yaad-theme");if(theme==="day"||theme==="night")document.documentElement.dataset.theme=theme}catch{ /* CSS follows the system */ }`}</script>
      </head>
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
