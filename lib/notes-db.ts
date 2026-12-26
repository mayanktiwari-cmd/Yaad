import { DataFailure } from "./server-failure";
import { z } from "zod";
import { getDbClient } from "./db";
import {
  initialDueAt,
  isDueNow,
  nextReviewSchedule,
  REVISION_INTERVALS,
  type ReviewResult,
  type RevisionInterval,
} from "./revision";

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
): Promise<NoteItem[]> {
  const db = getDbClient();
  let query = db
    .from("notes")
    .select("id, material_id, idea_id, kind, title, header, body, footer, source_quote, created_at, updated_at")
    .eq("visitor_id", visitorId)
    .order("updated_at", { ascending: false })
    .limit(100);
  if (kind) query = query.eq("kind", kind);
  const { data, error } = await query;
  if (error) throw new DataFailure("Could not load notes", error.code);
  return z.array(noteRowSchema).parse(data ?? []).map(toNoteItem);
}

export async function createNoteForVisitor(
  visitorId: string,
  input: {
    materialId?: string | null;
    kind: NoteKind;
    title: string;
    header?: string;
    body: string;
    footer?: string;
    sourceQuote?: string;
  },
): Promise<NoteItem> {
  const db = getDbClient();
  let ideaId: string | null = null;

  if (input.kind === "ai" && input.materialId) {
    const { data: ideaData, error: ideaErr } = await db
      .from("ideas")
      .insert({
        visitor_id: visitorId,
        material_id: input.materialId,
        title: input.title,
        explanation: input.body,
        source_quote: input.sourceQuote ?? "",
      })
      .select("id")
      .single();
    if (ideaErr) throw new DataFailure("Could not save idea", ideaErr.code);
    ideaId = (ideaData as { id: string }).id;
  }

  const { data, error } = await db
    .from("notes")
    .insert({
      visitor_id: visitorId,
      material_id: input.materialId ?? null,
      idea_id: ideaId,
      kind: input.kind,
      title: input.title,
      header: input.header ?? "",
      body: input.body,
      footer: input.footer ?? "",
      source_quote: input.sourceQuote ?? "",
    })
    .select("id, material_id, idea_id, kind, title, header, body, footer, source_quote, created_at, updated_at")
    .single();

  if (error) throw new DataFailure("Could not save note", error.code);
  const note = toNoteItem(noteRowSchema.parse(data));

  if (input.kind === "ai") {
    const { error: revErr } = await db.from("reviews").insert({
      visitor_id: visitorId,
      note_id: note.id,
      idea_id: ideaId,
      interval_days: REVISION_INTERVALS[0],
      due_at: initialDueAt().toISOString(),
    });
    if (revErr) throw new DataFailure("Could not schedule review", revErr.code);
  }

  return note;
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

export interface DueReviewItem {
  reviewId: string;
  noteId: string;
  materialId: string | null;
  title: string;
  body: string;
  sourceQuote: string;
  intervalDays: RevisionInterval;
  dueAt: string;
  lastResult: ReviewResult | null;
  reviewCount: number;
  isDemo: boolean;
}

export async function listReviewsForVisitor(visitorId: string): Promise<{
  due: DueReviewItem[];
  upcoming: DueReviewItem[];
}> {
  const db = getDbClient();
  const { data: revRows, error: revErr } = await db
    .from("reviews")
    .select("id, note_id, interval_days, due_at, last_result, review_count")
    .eq("visitor_id", visitorId)
    .order("due_at", { ascending: true })
    .limit(100);
  if (revErr) throw new DataFailure("Could not load reviews", revErr.code);

  const { data: notesRows, error: notesErr } = await db
    .from("notes")
    .select("id, material_id, title, body, source_quote")
    .eq("visitor_id", visitorId);
  if (notesErr) throw new DataFailure("Could not load review notes", notesErr.code);

  const { data: matRows, error: matErr } = await db
    .from("materials")
    .select("id, is_demo")
    .eq("visitor_id", visitorId);
  if (matErr) throw new DataFailure("Could not check demo flags", matErr.code);

  const noteMap = new Map(
    (notesRows ?? []).map((n) => {
      const rec = n as {
        id: string;
        material_id: string | null;
        title: string;
        body: string;
        source_quote: string;
      };
      return [rec.id, rec];
    }),
  );
  const demoMatIds = new Set(
    (matRows ?? [])
      .filter((m) => (m as { is_demo?: boolean }).is_demo)
      .map((m) => (m as { id: string }).id),
  );

  const due: DueReviewItem[] = [];
  const upcoming: DueReviewItem[] = [];
  const now = new Date();

  for (const row of revRows ?? []) {
    const r = row as {
      id: string;
      note_id: string;
      interval_days: number;
      due_at: string;
      last_result: ReviewResult | null;
      review_count: number;
    };
    const note = noteMap.get(r.note_id);
    if (!note) continue;
    const interval = (REVISION_INTERVALS.includes(r.interval_days as RevisionInterval)
      ? r.interval_days
      : 2) as RevisionInterval;
    const item: DueReviewItem = {
      reviewId: r.id,
      noteId: r.note_id,
      materialId: note.material_id,
      title: note.title,
      body: note.body,
      sourceQuote: note.source_quote,
      intervalDays: interval,
      dueAt: r.due_at,
      lastResult: r.last_result,
      reviewCount: r.review_count,
      isDemo: note.material_id ? demoMatIds.has(note.material_id) : false,
    };
    if (isDueNow(r.due_at, now)) due.push(item);
    else upcoming.push(item);
  }
  return { due, upcoming };
}

export async function recordReviewOutcome(
  visitorId: string,
  reviewId: string,
  result: ReviewResult,
): Promise<{ intervalDays: RevisionInterval; dueAt: string } | null> {
  const db = getDbClient();
  const { data: existing, error: getErr } = await db
    .from("reviews")
    .select("id, interval_days, review_count")
    .eq("visitor_id", visitorId)
    .eq("id", reviewId)
    .maybeSingle();

  if (getErr) throw new DataFailure("Could not find review", getErr.code);
  if (!existing) return null;

  const rec = existing as { interval_days: number; review_count: number };
  const current = (REVISION_INTERVALS.includes(rec.interval_days as RevisionInterval)
    ? rec.interval_days
    : 2) as RevisionInterval;
  const next = nextReviewSchedule(current, result);

  const { error: updErr } = await db
    .from("reviews")
    .update({
      interval_days: next.intervalDays,
      due_at: next.dueAt.toISOString(),
      last_result: result,
      review_count: rec.review_count + 1,
      updated_at: new Date().toISOString(),
    })
    .eq("visitor_id", visitorId)
    .eq("id", reviewId);
  if (updErr) throw new DataFailure("Could not update review", updErr.code);

  return { intervalDays: next.intervalDays, dueAt: next.dueAt.toISOString() };
}
