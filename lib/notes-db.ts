import { appendSection, type Section } from "./notebooks";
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
  folder: z.string().optional(),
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
  folder?: string;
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
    folder: r.folder ?? "",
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
  folder?: string,
  id?: string,
): Promise<NotePage> {
  const db = getDbClient();
  let query = db
    .from("notes")
    .select("id, material_id, idea_id, kind, folder, title, header, body, footer, source_quote, created_at, updated_at")
    .eq("visitor_id", visitorId)
    .order("updated_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(NOTE_PAGE_SIZE + 1);
  if (folder) query = query.eq("folder", folder);
  if (id) query = query.eq("id", id);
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

export async function listNotebookTargets(visitorId: string, after?: string) {
  let query = getDbClient().from("notes").select("id, title, updated_at")
    .eq("visitor_id", visitorId).eq("kind", "notebook").order("id").limit(101);
  if (after) query = query.gt("id", after);
  const { data, error } = await query;
  if (error) throw new DataFailure("Could not list notebooks", error.code);
  const rows = noteRowSchema.pick({ id: true, title: true, updated_at: true }).array().parse(data);
  return {
    notebooks: rows.slice(0, 100).map((r) => ({ id: r.id, title: r.title, updatedAt: r.updated_at })),
    after: rows.length > 100 ? rows[99].id : null,
  };
}

export class NotebookConflict extends Error {}
export class NotebookFull extends Error {}

export async function updateNoteForVisitor(
  visitorId: string,
  noteId: string,
  input: (Section & { updatedAt?: string }) | { append: Section; updatedAt: string },
): Promise<NoteItem | null> {
  const db = getDbClient();
  let fields;
  if ("append" in input) {
    const { data, error } = await db.from("notes").select("body, updated_at")
      .eq("visitor_id", visitorId).eq("kind", "notebook").eq("id", noteId).maybeSingle();
    if (error) throw new DataFailure("Could not load notebook", error.code);
    if (!data) return null;
    const current = noteRowSchema.pick({ body: true, updated_at: true }).parse(data);
    if (current.updated_at !== input.updatedAt) throw new NotebookConflict();
    const body = appendSection(current.body, input.append);
    if (!body) throw new NotebookFull();
    fields = { body };
  } else {
    fields = { title: input.title, header: input.header ?? "", body: input.body, footer: input.footer ?? "" };
  }

  // Compare the version in the write too, in case another tab edits after the read.
  const time = Math.max(Date.now(), input.updatedAt ? Date.parse(input.updatedAt) + 1 : 0);
  let query = db.from("notes").update({ ...fields, updated_at: new Date(time).toISOString() })
    .eq("visitor_id", visitorId).eq("id", noteId);
  if (input.updatedAt) query = query.eq("updated_at", input.updatedAt);
  if ("append" in input) query = query.eq("kind", "notebook");
  const { data, error } = await query
    .select("id, material_id, idea_id, kind, folder, title, header, body, footer, source_quote, created_at, updated_at")
    .maybeSingle();
  if (error) throw new DataFailure("Could not update note", error.code);
  if (!data && input.updatedAt) throw new NotebookConflict();
  return data ? toNoteItem(noteRowSchema.parse(data)) : null;
}
