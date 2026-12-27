import { getDbClient } from "./db";
import { DEMO_MATERIAL, DEMO_PAST_IDEA, DEMO_PAST_MATERIAL } from "./demo-data";
import { insertMaterialForVisitor } from "./materials-db";

export async function seedDemoForVisitor(
  visitorId: string,
): Promise<{ materialId: string }> {
  const db = getDbClient();
  const existing = await db.from("materials").select("id")
    .eq("visitor_id", visitorId).eq("is_demo", true).eq("title", DEMO_MATERIAL.title)
    .order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (existing.error) throw new Error("Could not look up the sample reading.");
  if (existing.data) return { materialId: existing.data.id };

  const past = await insertMaterialForVisitor(visitorId, {
    ...DEMO_PAST_MATERIAL,
    isDemo: true,
  });

  const { error: ideaErr } = await db.from("ideas").insert({
    visitor_id: visitorId,
    material_id: past.id,
    title: DEMO_PAST_IDEA.title,
    explanation: DEMO_PAST_IDEA.explanation,
    source_quote: DEMO_PAST_IDEA.sourceQuote,
  });
  if (ideaErr) throw new Error(`Could not seed demo idea: ${ideaErr.message}`);

  const current = await insertMaterialForVisitor(visitorId, {
    ...DEMO_MATERIAL,
    isDemo: true,
  });

  const { data: noteData, error: noteErr } = await db
    .from("notes")
    .insert({
      visitor_id: visitorId,
      material_id: current.id,
      kind: "ai",
      title: "[Demo] Why testing yourself beats rereading",
      body: "Pulling an idea from memory strengthens recall more than passive highlighting.",
      source_quote:
        "Testing yourself feels harder than passive reading, yet that effort strengthens the memory trace and slows forgetting.",
    })
    .select("id")
    .single();
  if (noteErr) throw new Error(`Could not seed demo note: ${noteErr.message}`);

  const twoDays = new Date(Date.now() + 2 * 86_400_000).toISOString();
  const { error: revErr } = await db.from("reviews").insert({
    visitor_id: visitorId,
    note_id: (noteData as { id: string }).id,
    interval_days: 2,
    due_at: twoDays,
  });
  if (revErr) throw new Error(`Could not seed demo review: ${revErr.message}`);

  return { materialId: current.id };
}

export async function skipDemoReviewsAhead(
  visitorId: string,
  days: number = 3,
): Promise<number> {
  const db = getDbClient();
  const { data: demoMats, error: matErr } = await db
    .from("materials")
    .select("id")
    .eq("visitor_id", visitorId)
    .eq("is_demo", true);
  if (matErr) throw new Error(`Could not find demo material: ${matErr.message}`);
  const matIds = (demoMats ?? []).map((m) => (m as { id: string }).id);
  if (matIds.length === 0) return 0;

  const { data: demoNotes, error: noteErr } = await db
    .from("notes")
    .select("id")
    .eq("visitor_id", visitorId)
    .in("material_id", matIds);
  if (noteErr) throw new Error(`Could not find demo notes: ${noteErr.message}`);
  const noteIds = (demoNotes ?? []).map((n) => (n as { id: string }).id);
  if (noteIds.length === 0) return 0;

  const pastDue = new Date(Date.now() - days * 86_400_000).toISOString();
  const { data: updated, error: updErr } = await db
    .from("reviews")
    .update({ due_at: pastDue, updated_at: new Date().toISOString() })
    .eq("visitor_id", visitorId)
    .in("note_id", noteIds)
    .select("id");
  if (updErr) throw new Error(`Could not skip demo reviews ahead: ${updErr.message}`);
  return (updated ?? []).length;
}
