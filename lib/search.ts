import { z } from "zod";
import { isIP } from "node:net";
import { replyLanguage } from "./reply-language";

export const topicInput = z.object({
  topic: z.string().trim().min(3).max(300), materialId: z.uuid().optional(),
  language: replyLanguage.optional(),
  spoken: replyLanguage.optional(),
}).strict();

function publicLink(value: string) {
  if (!URL.canParse(value)) return false;
  const link = new URL(value);
  const host = link.hostname.replace(/\.$/, "");
  return link.protocol === "https:" && !link.username && !link.password && !link.port
    && host.includes(".") && !isIP(host) && !/\.(local|localhost|internal)$/i.test(host);
}

const safeUrl = z.string().max(2048).refine(publicLink);
const hit = z.object({ url: safeUrl, title: z.string(), content: z.string() });
export type Source = { title: string; url: string; excerpt: string };

export function readSources(payload: unknown): Source[] {
  const { results } = z.object({ results: z.unknown().array().max(10) }).parse(payload);
  const urls = new Set<string>();
  const sources: Source[] = [];
  for (const item of results) {
    const parsed = hit.safeParse(item);
    if (!parsed.success) continue;
    const { title, content, url } = parsed.data;
    const link = new URL(url);
    link.hash = "";
    const excerpt = content.trim().slice(0, 1200);
    if (urls.has(link.href) || excerpt.length < 40 || !title.trim()) continue;
    urls.add(link.href);
    sources.push({ title: title.trim().slice(0, 180), excerpt, url: link.href });
  }
  return sources.slice(0, 5);
}

const factText = z.string().trim().min(8).max(180).refine((text) =>
  /[\p{L}\p{N}]/u.test(text) && /[.।。]["”']?$/u.test(text)
  && !/https?:|www\.|\]\(|\.\.\.|…|placeholder|(^|\s)#|[<>]/i.test(text));
const citation = z.object({ text: factText, url: safeUrl });
export const webContext = z.union([
  z.object({ facts: z.array(citation).min(1).max(2) }),
  z.object({ reason: z.enum(["unavailable", "limit", "no_match", "length"]) }),
]);
export type WebContext = z.infer<typeof webContext>;
export type Lookup = { sources: Source[] } | Extract<WebContext, { reason: string }>;

type Fact = z.infer<typeof citation>;
const sentences = new Intl.Segmenter("en", { granularity: "sentence" });

// Exclude navigation, headings, long transcripts and truncated snippets before
// they can steer the answer. Keep the original link outside the model.
export function candidateFacts(sources: Source[]): Fact[] {
  const seen = new Set<string>();
  return sources.flatMap(({ url, excerpt }) => {
    const facts: Fact[] = [];
    for (const { segment } of sentences.segment(excerpt)) {
      const text = segment.replace(/\s+/gu, " ").trim();
      if (!factText.safeParse(text).success || seen.has(text)) continue;
      seen.add(text);
      facts.push({ text, url });
      if (facts.length === 4) break;
    }
    return facts;
  });
}

const words = (text: string): string[] => text.toLowerCase().normalize().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];

// For a named concept, prefer a sentence containing the complete term and
// a separate subject word from the question. This is a match, not a truth score.
export function matchingFact(question: string, answer: string, candidates: Fact[]) {
  const topic = words(question).filter((word) => word.length >= 5);
  for (const match of answer.slice(0, 600).matchAll(/\*\*([^*\n]{8,80})\*\*/g)) {
    const term = words(match[1]);
    if (term.length < 2 || term.length > 6) continue;
    const subject = topic.filter((word) => !term.includes(word));
    const fact = candidates.find(({ text }) => {
      const tokens = words(text);
      return subject.some((word) => tokens.includes(word))
        && (" " + tokens.join(" ") + " ").includes(" " + term.join(" ") + " ");
    });
    if (fact) return fact;
  }
}

// A model can choose a sentence by number, never supply a link or quote.
export function selectedFacts(candidates: Fact[], selections: unknown[]): WebContext {
  const facts: Fact[] = [];
  for (const id of selections) {
    if (typeof id !== "number" || !Number.isInteger(id)) continue;
    const fact = candidates[id - 1];
    if (!fact || facts.includes(fact)) continue;
    facts.push(fact);
    if (facts.length === 2) break;
  }
  return facts.length ? { facts } : { reason: "no_match" };
}
