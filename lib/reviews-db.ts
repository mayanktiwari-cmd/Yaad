import { getDbClient } from "./db";
import { DataFailure } from "./server-failure";
import {
  isDueNow,
  nextReviewSchedule,
  REVISION_INTERVALS,
  type ReviewResult,
  type RevisionInterval,
} from "./revision";

export async function countDueReviews(visitorId: string): Promise<number> {
  const { count, error } = await getDbClient()
    .from("reviews")
    .select("id", { head: true, count: "exact" })
    .eq("visitor_id", visitorId)
    .lte("due_at", new Date().toISOString());
  if (error || count === null) throw new DataFailure("Could not count reviews", error?.code);
  return count;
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

  if (!revRows?.length) return { due: [], upcoming: [] };
  const noteIds = revRows.map((row) => (row as { note_id: string }).note_id);
  const { data: notesRows, error: notesErr } = await db
    .from("notes")
    .select("id, material_id, title, body, source_quote")
    .in("id", noteIds)
    .eq("visitor_id", visitorId);
  if (notesErr) throw new DataFailure("Could not load review notes", notesErr.code);

  const materialIds = (notesRows ?? [])
    .map((row) => (row as { material_id: string | null }).material_id)
    .filter((id): id is string => !!id);
  const { data: matRows, error: matErr } = materialIds.length ? await db
    .from("materials")
    .select("id, is_demo")
    .in("id", materialIds)
    .eq("visitor_id", visitorId) : { data: [], error: null };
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

export async function getReviewNote(visitorId: string, reviewId: string): Promise<{ body: string; sourceQuote: string } | null> {
  const db = getDbClient();
  const review = await db.from("reviews").select("note_id")
    .eq("visitor_id", visitorId).eq("id", reviewId).maybeSingle();
  if (review.error) throw new DataFailure("Could not find review", review.error.code);
  if (!review.data) return null;
  const note = await db.from("notes").select("body, source_quote")
    .eq("visitor_id", visitorId).eq("id", (review.data as { note_id: string }).note_id).maybeSingle();
  if (note.error) throw new DataFailure("Could not load review note", note.error.code);
  if (!note.data) return null;
  const { body, source_quote } = note.data as { body: string; source_quote: string };
  return { body, sourceQuote: source_quote };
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
