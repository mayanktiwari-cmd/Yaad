import type { KeyboardEvent } from "react";

export function switchTab(event: KeyboardEvent<HTMLDivElement>) {
  const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button[role="tab"]:enabled'));
  const index = tabs.findIndex(tab => tab === event.target);
  if (index < 0) return;
  const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: tabs.length - 1 };
  if (!Object.hasOwn(next, event.key)) return;
  event.preventDefault();
  const target = tabs[(next[event.key as keyof typeof next] + tabs.length) % tabs.length];
  target.focus();
  target.click();
}
