import { DataFailure } from "./server-failure";
import { z } from "zod";
import { getDbClient } from "./db";

const messageRowSchema = z.object({
  id: z.string().uuid(),
  role: z.enum(["user", "assistant"]),
  content: z.string(),
  passage: z.string().nullable().optional(),
  cited_source: z.string().nullable().optional(),
  prompt_version: z.string().nullable().optional(),
  created_at: z.string(),
});

export interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  passage: string | null;
  citedSource: string | null;
  createdAt: string;
}

export async function listMessagesForMaterial(
  visitorId: string,
  materialId: string,
): Promise<ChatMessageItem[]> {
  const db = getDbClient();
  const { data, error } = await db
    .from("messages")
    .select("id, role, content, passage, cited_source, prompt_version, created_at")
    .eq("visitor_id", visitorId)
    .eq("material_id", materialId)
    .order("created_at", { ascending: true })
    .limit(50);

  if (error) throw new DataFailure("Could not load chat messages", error.code);
  return z
    .array(messageRowSchema)
    .parse(data ?? [])
    .map((r) => ({
      id: r.id,
      role: r.role,
      content: r.content,
      passage: r.passage ?? null,
      citedSource: r.cited_source ?? null,
      createdAt: r.created_at,
    }));
}

export async function insertMessageForMaterial(input: {
  visitorId: string;
  materialId: string;
  role: "user" | "assistant";
  content: string;
  passage?: string | null;
  citedSource?: string | null;
  promptVersion?: string | null;
}): Promise<ChatMessageItem> {
  const db = getDbClient();
  const { data, error } = await db
    .from("messages")
    .insert({
      visitor_id: input.visitorId,
      material_id: input.materialId,
      role: input.role,
      content: input.content,
      passage: input.passage ?? null,
      cited_source: input.citedSource ?? null,
      prompt_version: input.promptVersion ?? null,
    })
    .select("id, role, content, passage, cited_source, prompt_version, created_at")
    .single();

  if (error) throw new DataFailure("Could not save message", error.code);
  const r = messageRowSchema.parse(data);
  return {
    id: r.id,
    role: r.role,
    content: r.content,
    passage: r.passage ?? null,
    citedSource: r.cited_source ?? null,
    createdAt: r.created_at,
  };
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
