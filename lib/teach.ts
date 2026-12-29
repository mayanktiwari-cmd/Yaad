import { z } from "zod";

export const conceptSchema = z.object({
  title: z.string().trim().min(1).max(160),
  idea: z.string().trim().min(4).max(600),
  quote: z.string().trim().min(8).max(800),
});
export const rubricSchema = conceptSchema.extend({ id: z.string().uuid() }).array().min(1).max(5);
export type Concept = z.infer<typeof rubricSchema>[number];
export type Assessment = {
  items: (Omit<Concept, "id"> & { result: "covered" | "missed" | "uncertain" })[];
  followUp: string | null;
  scheduled: number;
  recallDue?: string | null;
};

export function verifiedIdeas(text: string, ideas: z.infer<typeof conceptSchema>[]) {
  const source = text.replace(/\s+/g, " ");
  const seen = new Set<string>();
  return ideas.filter(({ quote }) => {
    const key = quote.replace(/\s+/g, " ");
    if (!source.includes(key) || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 5);
}

export function coverage(probability: number): Assessment["items"][number]["result"] {
  if (probability >= 0.74) return "covered";
  if (probability <= 0.26) return "missed";
  return "uncertain";
}

export function learnerText(rounds: { answer: string }[], draft: string) {
  return [...rounds.map((round) => round.answer), draft].map((s) => s.trim()).join("\n");
}

// Catch common giveaway questions even if the model ignores the instruction.
export function protectsRecall(idea: string, question: string) {
  const tokens = (text: string) => text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{M}]+|\p{N}+/gu) ?? [];
  const words = tokens(idea);
  const asked = tokens(question);
  const numbers = new Set(words.filter(word => /^\p{N}/u.test(word)));
  if (asked.some(word => numbers.has(word))) return false;
  const phrase = " " + asked.join(" ") + " ";
  for (let i = 0; i + 6 <= words.length; i++) {
    if (phrase.includes(" " + words.slice(i, i + 6).join(" ") + " ")) return false;
  }
  return true;
}
