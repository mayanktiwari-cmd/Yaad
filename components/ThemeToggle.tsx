"use client";

import { useSyncExternalStore } from "react";

const STORAGE_KEY = "yaad-theme";
const choices = [["system", "System"], ["day", "Day"], ["night", "Night"]] as const;
type Choice = typeof choices[number][0];

// The script in the page head sets data-theme before anything is drawn.
// Without it, the stylesheet follows the device.
function current(): Choice {
  const theme = document.documentElement.dataset.theme;
  return theme === "day" || theme === "night" ? theme : "system";
}

function subscribe(changed: () => void) {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function choose(theme: Choice) {
  if (theme === "system") delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  try {
    if (theme === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Storage can be blocked. The choice still applies until the page is closed.
  }
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, current, () => null);
  return <div className="segments" role="group" aria-label="Theme">
    {choices.map(([value, label]) => (
      <button key={value} type="button" aria-pressed={theme === value} onClick={() => choose(value)}>{label}</button>
    ))}
  </div>;
}
