"use client";

import { useEffect, useState } from "react";

type Theme = "day" | "night";
const STORAGE_KEY = "yaad-theme";

function getInitialTheme(): Theme {
  if (typeof document !== "undefined") {
    const attr = document.documentElement.dataset.theme;
    if (attr === "day" || attr === "night") return attr;
  }
  if (typeof window !== "undefined") {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "day" || saved === "night") return saved;
    } catch {
      // Storage may be blocked in strict privacy modes; fall back to system preference.
    }
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "night"
      : "day";
  }
  return "day";
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("day");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const initial = getInitialTheme();
    document.documentElement.dataset.theme = initial;
    // Sync client preference after hydration without mismatching SSR markup.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(initial);
    setMounted(true);
  }, []);

  function toggle() {
    const next: Theme = theme === "day" ? "night" : "day";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage write errors while keeping the in-session theme active.
    }
  }

  return (
    <button
      type="button"
      className="theme-btn"
      onClick={toggle}
      aria-label={mounted && theme === "night" ? "Switch to Day theme" : "Switch to Night theme"}
    >
      {!mounted ? "Theme" : theme === "night" ? "Switch to Day" : "Switch to Night"}
    </button>
  );
}
