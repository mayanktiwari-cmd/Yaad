import { z } from "zod";
import { isIP } from "node:net";

export const topicInput = z.object({
  topic: z.string().trim().min(3).max(300), materialId: z.uuid().optional(),
}).strict();

const hit = z.object({
  url: z.string().max(2048), title: z.string(), content: z.string(),
});

export type Source = { title: string; url: string; excerpt: string };
export type Lesson = { sources: Source[]; steps: { text: string; source: number }[] };

export function readSources(payload: unknown): Source[] {
  const { results } = z.object({ results: z.unknown().array().max(10) }).parse(payload);
  const urls = new Set<string>();
  const sources: Source[] = [];
  for (const item of results) {
    const parsed = hit.safeParse(item);
    if (!parsed.success) continue;
    const { title, content, url } = parsed.data;
    if (!URL.canParse(url)) continue;
    const link = new URL(url);
    if (link.protocol !== "https:" || link.username || link.password || link.port ||
        !link.hostname.includes(".") || isIP(link.hostname) || /\.(local|localhost|internal)$/i.test(link.hostname)) continue;
    link.hash = "";
    const excerpt = content.replace(/\s+/gu, " ").trim().slice(0, 1200);
    if (urls.has(link.href) || excerpt.length < 40 || !title.trim()) continue;
    urls.add(link.href);
    sources.push({ title: title.trim().slice(0, 180), excerpt, url: link.href });
  }
  return sources.slice(0, 5);
}

export function citedSteps(lesson: Lesson): Lesson["steps"] {
  const used = new Set<string>();
  return lesson.steps.filter(({ text, source }) => {
    if (!Number.isInteger(source) || source < 1 || source > lesson.sources.length ||
        used.has(text) || text.length < 24 || /https?:|www\.|\]\(|\.\.\.|…|placeholder/i.test(text)) return false;
    used.add(text);
    return true;
  });
}
