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
  limit: 6 | 50 = 50,
): Promise<ChatMessageItem[]> {
  const db = getDbClient();
  const { data, error } = await db
    .from("messages")
    .select(messageColumns)
    .eq("visitor_id", visitorId)
    .eq("material_id", materialId)
    .order("created_at", { ascending: false })
    .limit(limit);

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

export async function deleteMessages(visitorId: string, materialId: string, ids: string[]) {
  const { error } = await getDbClient().from("messages").delete()
    .eq("visitor_id", visitorId).eq("material_id", materialId).in("id", ids);
  if (error) throw new DataFailure("Could not delete chat turn", error.code);
}

export async function findRelevantPastSnippets(
  visitorId: string,
  currentMaterialId: string,
  query: string,
): Promise<Array<{ title: string; excerpt: string }>> {
  const terms = [...new Set(query.toLowerCase().match(/[\p{L}\p{M}\p{N}]{3,64}/gu))].slice(0, 12);
  if (!terms.length) return [];
  const { data, error } = await getDbClient().rpc("reading_matches", {
    p_owner: visitorId, p_current: currentMaterialId, p_terms: terms,
  });
  if (error) throw new DataFailure("Could not search past reading", error.code);
  return z.array(z.object({ title: z.string(), excerpt: z.string() })).max(3).parse(data);
}
