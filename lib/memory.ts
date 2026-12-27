import { z } from "zod";

const scores = z.array(z.object({
  title: z.string(), result: z.enum(["covered", "missed", "uncertain"]),
})).min(1).max(5);
export const memorySchema = z.object({
  ready: z.number().int().nonnegative(), next: z.string().nullable(), now: z.string(),
  items: z.array(z.object({
    id: z.string().uuid(), title: z.string(), due: z.string(), ready: z.boolean(),
    finished: z.string().nullable(), baseline: scores.nullable(), scores: scores.nullable(),
  })),
});
export type MemoryQueue = z.infer<typeof memorySchema>;
export type Challenge = MemoryQueue["items"][number];

export function coverageSummary(items: z.infer<typeof scores>) {
  const covered = items.filter(item => item.result === "covered").length;
  return `${covered}/${items.length} · ${Math.round(100 * covered / items.length)}%`;
}
