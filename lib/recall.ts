import type { ReviewResult } from "./revision";

// Notes made from a missed idea take their title from the start of the answer.
// Showing it whole would give the answer away, so keep only its opening words.
export function recallCue(title: string, body: string): string {
  const start = title.replace(/(?:\.{3}|…)$/u, "").trim();
  const words = start.split(/\s+/u);
  if (words.length < 5 || !body.trim().toLowerCase().startsWith(start.toLowerCase())) return title;
  return words.slice(0, 3).join(" ") + " …";
}

// Prism suggests a result. The student always makes the final choice.
export function suggestedResult({ score, isNotSure }: { score: number; isNotSure: boolean }): ReviewResult | null {
  if (isNotSure) return null;
  return score === 3 ? "strong" : score === 2 ? "partly" : "wrong";
}
