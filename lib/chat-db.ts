import { DataFailure } from "./server-failure";
import { z } from "zod";
import { getDbClient } from "./db";
import { webContext, type WebContext } from "./search";
import { replyLocale, type ReplyLocale } from "./reply-language";

const messageColumns = "id, role, content, passage, cited_source, web_context, reply_locale, created_at";

const messageRowSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  passage: z.string().nullable().optional(),
  cited_source: z.string().nullable().optional(),
  web_context: webContext.nullish().catch(null),
  reply_locale: replyLocale.nullish().catch(null),
  prompt_version: z.string().nullable().optional(),
  created_at: z.string(),
});

export interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  passage: string | null;
  citedSource: string | null;
  web?: WebContext;
  locale?: ReplyLocale;
  createdAt: string;
}

export async function listMessagesForMaterial(
  visitorId: string,
  materialId: string,
): Promise<ChatMessageItem[]> {
  const db = getDbClient();
  const { data, error } = await db
    .from("messages")
    .select(messageColumns)
    .eq("visitor_id", visitorId)
    .eq("material_id", materialId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw new DataFailure("Could not load chat messages", error.code);
  return parseMessages(data).reverse();
}

function parseMessages(data: unknown): ChatMessageItem[] {
  return z.array(messageRowSchema).parse(data).map((r) => ({
    id: r.id,
    role: r.role,
    content: r.content,
    passage: r.passage ?? null,
    citedSource: r.cited_source ?? null,
    web: r.web_context ?? undefined,
    locale: r.reply_locale ?? undefined,
    createdAt: r.created_at,
  }));
}

export async function insertChatTurn(input: {
  visitorId: string;
  materialId: string;
  question: string;
  answer: string;
  passage: string;
  citedSource: string | null;
  promptVersion: string;
  web?: WebContext;
  locale?: ReplyLocale;
}) {
  const now = Date.now();
  const shared = {
    visitor_id: input.visitorId, material_id: input.materialId, passage: input.passage || null,
  };
  const { data, error } = await getDbClient().from("messages")
    .insert([
      { ...shared, role: "user", content: input.question, created_at: new Date(now).toISOString(),
        cited_source: null, prompt_version: null, web_context: null, reply_locale: null },
      { ...shared, role: "assistant", content: input.answer, created_at: new Date(now + 1).toISOString(),
        cited_source: input.citedSource, prompt_version: input.promptVersion, web_context: input.web ?? null,
        reply_locale: input.locale ?? null },
    ])
    .select(messageColumns);

  if (error) throw new DataFailure("Could not save chat turn", error.code);
  return parseMessages(data).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function findRelevantPastSnippets(
  visitorId: string,
  currentMaterialId: string,
  query: string,
): Promise<Array<{ title: string; excerpt: string }>> {
  const db = getDbClient();
  const { data, error } = await db
    .from("materials")
    .select("id, title, extracted_text")
    .eq("visitor_id", visitorId)
    .neq("id", currentMaterialId)
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) throw new DataFailure("Could not search past reading", error.code);
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const scored = (data ?? []).map((row) => {
    const rec = row as { title: string; extracted_text: string };
    const lower = `${rec.title} ${rec.extracted_text}`.toLowerCase();
    const hits = words.filter((w) => lower.includes(w)).length;
    return {
      title: rec.title,
      excerpt: rec.extracted_text.slice(0, 700),
      hits,
    };
  });

  return scored
    .filter((s) => s.hits > 0)
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 3)
    .map(({ title, excerpt }) => ({ title, excerpt }));
}
