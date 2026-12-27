import { z } from "zod";

export const comparison = z.array(z.string().uuid().transform(id => id.toLowerCase()))
  .min(2).max(3).refine(ids => new Set(ids).size === ids.length);

export const hits = z.array(z.object({
  id: z.string().uuid(), material: z.string().uuid().nullable(),
  kind: z.enum(["chat","reading","sticky","ai","notebook"]),
  title: z.string(), snippet: z.string(),
}));
export type Hit = z.infer<typeof hits>[number];

export function flashcard(text: string) {
  const front = text.replace(/\s+/gu, " ").trim();
  if (front.length > 160 || front.length < 4) return null;
  const words = front.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu);
  if (!words || words.length < 2) return null;
  const term = words.reduce((best, word) => word.length > best.length ? word : best);
  return front.replaceAll(term, "…");
}
