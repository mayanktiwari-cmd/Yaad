import { classifyIdeaHealth, isDueNow, type IdeaHealth, type ReviewResult } from "./revision";

export interface DayBucket {
  day: string;
  count: number;
}

export interface ProfileStats {
  pagesByDay: DayBucket[];
  notesByDay: DayBucket[];
  health: Record<IdeaHealth, number>;
  revisionsDone: number;
  revisionsDue: number;
  weakestIdeas: Array<{
    ideaId: string;
    title: string;
    intervalDays: number;
    lastResult: ReviewResult | null;
    noteId: string;
  }>;
}

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

function lastNDays(days: number, now: Date): string[] {
  const keys: string[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now.getTime() - i * 86_400_000);
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

function bucketByDay(isos: string[], keys: string[]): DayBucket[] {
  const counts = new Map<string, number>();
  for (const iso of isos) {
    const key = dayKey(iso);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return keys.map((day) => ({ day, count: counts.get(day) ?? 0 }));
}

export function computeProfileStats(input: {
  materialDates: string[];
  noteDates: string[];
  reviews: Array<{
    noteId: string;
    ideaId: string | null;
    ideaTitle: string;
    intervalDays: number;
    dueAt: string;
    lastResult: ReviewResult | null;
    reviewCount: number;
  }>;
  now?: Date;
}): ProfileStats {
  const now = input.now ?? new Date();
  const days = lastNDays(7, now);
  const health: Record<IdeaHealth, number> = { strong: 0, shaky: 0, forgotten: 0 };
  let revisionsDone = 0;
  let revisionsDue = 0;

  for (const review of input.reviews) {
    health[classifyIdeaHealth(review.intervalDays, review.lastResult)] += 1;
    revisionsDone += review.reviewCount;
    if (isDueNow(review.dueAt, now)) revisionsDue += 1;
  }

  const weakestIdeas = [...input.reviews]
    .sort((a, b) => {
      const rank = (r: ReviewResult | null) =>
        r === "wrong" ? 0 : r === "partly" ? 1 : r === null ? 2 : 3;
      const diff = rank(a.lastResult) - rank(b.lastResult);
      return diff !== 0 ? diff : a.intervalDays - b.intervalDays;
    })
    .slice(0, 3)
    .map((r) => ({
      ideaId: r.ideaId ?? r.noteId,
      title: r.ideaTitle,
      intervalDays: r.intervalDays,
      lastResult: r.lastResult,
      noteId: r.noteId,
    }));

  return {
    pagesByDay: bucketByDay(input.materialDates, days),
    notesByDay: bucketByDay(input.noteDates, days),
    health,
    revisionsDone,
    revisionsDue,
    weakestIdeas,
  };
}
