import { DataFailure } from "./server-failure";
import { z } from "zod";
import { NOTE_PAGE_SIZE, notePage, type NotePage } from "./note-page";
import { getDbClient } from "./db";

export const NOTE_KINDS = ["ai", "sticky", "notebook"] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

const noteRowSchema = z.object({
  id: z.string().uuid(),
  material_id: z.string().uuid().nullable().optional(),
  idea_id: z.string().uuid().nullable().optional(),
  kind: z.enum(NOTE_KINDS),
  title: z.string(),
  header: z.string(),
  body: z.string(),
  footer: z.string(),
  source_quote: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export interface NoteItem {
  id: string;
  materialId: string | null;
  ideaId: string | null;
  kind: NoteKind;
  title: string;
  header: string;
  body: string;
  footer: string;
  sourceQuote: string;
  createdAt: string;
  updatedAt: string;
}

function toNoteItem(r: z.infer<typeof noteRowSchema>): NoteItem {
  return {
    id: r.id,
    materialId: r.material_id ?? null,
    ideaId: r.idea_id ?? null,
    kind: r.kind,
    title: r.title,
    header: r.header,
    body: r.body,
    footer: r.footer,
    sourceQuote: r.source_quote,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function listNotesForVisitor(
  visitorId: string,
  kind?: NoteKind,
  cursor?: [string, string],
): Promise<NotePage> {
  const db = getDbClient();
  let query = db
    .from("notes")
    .select("id, material_id, idea_id, kind, title, header, body, footer, source_quote, created_at, updated_at")
    .eq("visitor_id", visitorId)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(NOTE_PAGE_SIZE + 1);
  if (kind) query = query.eq("kind", kind);
  if (cursor) {
    const [updated, id] = cursor;
    query = query.or(`updated_at.lt.${updated},and(updated_at.eq.${updated},id.lt.${id})`);
  }
  const { data, error } = await query;
  if (error) throw new DataFailure("Could not load notes", error.code);
  return notePage(z.array(noteRowSchema).parse(data ?? []).map(toNoteItem));
}

export async function createNoteForVisitor(
  visitorId: string,
  input: {
    requestId: string;
    materialId?: string | null;
    kind: NoteKind;
    title: string;
    header?: string;
    body: string;
    footer?: string;
    sourceQuote?: string;
  },
): Promise<NoteItem> {
  const { data, error } = await getDbClient()
    .rpc("save_study_note", {
      p_visitor: visitorId,
      p_request: input.requestId,
      p_material: input.materialId ?? null,
      p_kind: input.kind,
      p_title: input.title,
      p_header: input.header ?? "",
      p_body: input.body,
      p_footer: input.footer ?? "",
      p_quote: input.sourceQuote ?? "",
    })
    .single();
  if (error) throw new DataFailure("Could not save note", error.code);
  return toNoteItem(noteRowSchema.parse(data));
}

export async function updateNoteForVisitor(
  visitorId: string,
  noteId: string,
  input: { title: string; header?: string; body: string; footer?: string },
): Promise<NoteItem | null> {
  const db = getDbClient();
  const { data, error } = await db
    .from("notes")
    .update({
      title: input.title,
      header: input.header ?? "",
      body: input.body,
      footer: input.footer ?? "",
      updated_at: new Date().toISOString(),
    })
    .eq("visitor_id", visitorId)
    .eq("id", noteId)
    .select("id, material_id, idea_id, kind, title, header, body, footer, source_quote, created_at, updated_at")
    .maybeSingle();

  if (error) throw new DataFailure("Could not update note", error.code);
  return data ? toNoteItem(noteRowSchema.parse(data)) : null;
}
