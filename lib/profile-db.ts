import { storageConfigured, removeVisitorOriginals } from "./originals";
import { getDbClient } from "./db";
import { computeProfileStats, type ProfileStats } from "./profile-stats";
import type { ReviewResult } from "./revision";

export async function getProfileStatsForVisitor(
  visitorId: string,
): Promise<ProfileStats> {
  const db = getDbClient();
  const [matRes, noteRes, revRes] = await Promise.all([
    db.from("materials").select("created_at").eq("visitor_id", visitorId),
    db.from("notes").select("id, title, created_at").eq("visitor_id", visitorId),
    db
      .from("reviews")
      .select("note_id, idea_id, interval_days, due_at, last_result, review_count")
      .eq("visitor_id", visitorId),
  ]);

  if (matRes.error) throw new Error(`Could not load materials: ${matRes.error.message}`);
  if (noteRes.error) throw new Error(`Could not load notes: ${noteRes.error.message}`);
  if (revRes.error) throw new Error(`Could not load reviews: ${revRes.error.message}`);

  const noteTitles = new Map(
    (noteRes.data ?? []).map((n) => {
      const rec = n as { id: string; title: string };
      return [rec.id, rec.title];
    }),
  );

  return computeProfileStats({
    materialDates: (matRes.data ?? []).map((m) => (m as { created_at: string }).created_at),
    noteDates: (noteRes.data ?? []).map((n) => (n as { created_at: string }).created_at),
    reviews: (revRes.data ?? []).map((r) => {
      const rec = r as {
        note_id: string;
        idea_id: string | null;
        interval_days: number;
        due_at: string;
        last_result: ReviewResult | null;
        review_count: number;
      };
      return {
        noteId: rec.note_id,
        ideaId: rec.idea_id,
        ideaTitle: noteTitles.get(rec.note_id) ?? "Study idea",
        intervalDays: rec.interval_days,
        dueAt: rec.due_at,
        lastResult: rec.last_result,
        reviewCount: rec.review_count,
      };
    }),
  });
}

export async function deleteAllVisitorData(visitorId: string): Promise<void> {
  const db = getDbClient();
  if (storageConfigured()) {
    await removeVisitorOriginals(visitorId);
  } else {
    const { data, error } = await db.from("materials").select("id")
      .eq("visitor_id", visitorId).not("original_mime", "is", null).limit(1);
    if (error || data?.length) throw new Error("Cannot verify deletion of originals. Please retry later.");
  }
  const tables = [
    "last_lessons",
    "study_profiles",
    "reading_positions",
    "teach_rubrics",
    "links",
    "attempts",
    "questions",
    "reviews",
    "notes",
    "messages",
    "ideas",
    "materials",
    "usage",
  ] as const;

  for (const table of tables) {
    const { error } = await db.from(table).delete().eq("visitor_id", visitorId);
    if (error) {
      throw new Error(`Could not delete data from ${table}: ${error.message}`);
    }
  }
}
