export const REVISION_INTERVALS = [2, 3, 7, 14, 30] as const;
export type RevisionInterval = (typeof REVISION_INTERVALS)[number];
export type ReviewResult = "strong" | "partly" | "wrong";

const DAY_MS = 24 * 60 * 60 * 1000;

export function initialDueAt(now: Date = new Date()): Date {
  return new Date(now.getTime() + REVISION_INTERVALS[0] * DAY_MS);
}

/**
 * Simple rule-based spaced review scheduler (not a trained memory model).
 * - First due: 2 days after accepting an AI note.
 * - strong: advance along 2 -> 3 -> 7 -> 14 -> 30 days.
 * - partly: repeat the same interval.
 * - wrong: reset back to 2 days.
 */
export function nextReviewSchedule(
  currentInterval: RevisionInterval,
  result: ReviewResult,
  now: Date = new Date(),
): { intervalDays: RevisionInterval; dueAt: Date } {
  let nextInterval: RevisionInterval = currentInterval;
  if (result === "wrong") {
    nextInterval = REVISION_INTERVALS[0];
  } else if (result === "strong") {
    const idx = REVISION_INTERVALS.indexOf(currentInterval);
    nextInterval =
      idx === -1 || idx === REVISION_INTERVALS.length - 1
        ? REVISION_INTERVALS[REVISION_INTERVALS.length - 1]
        : REVISION_INTERVALS[idx + 1];
  }
  return {
    intervalDays: nextInterval,
    dueAt: new Date(now.getTime() + nextInterval * DAY_MS),
  };
}

export function isDueNow(dueAtIso: string, now: Date = new Date()): boolean {
  const dueMs = Date.parse(dueAtIso);
  if (Number.isNaN(dueMs)) return false;
  return dueMs <= now.getTime();
}

export type IdeaHealth = "strong" | "shaky" | "forgotten";

export function classifyIdeaHealth(
  intervalDays: number,
  lastResult: ReviewResult | null,
): IdeaHealth {
  if (lastResult === "wrong") return "forgotten";
  if (lastResult === "strong" && intervalDays >= 7) return "strong";
  return "shaky";
}
