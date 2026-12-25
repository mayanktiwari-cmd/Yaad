import { getDbClient } from "./db";
import { explainIdeaConnection } from "./sarvam/chat";
import { DEFAULT_LINK_THRESHOLD, matchRelatedIdea } from "./sarvam/prism";

export interface ConnectionView {
  id: string;
  sourceQuote: string;
  targetTitle: string;
  targetQuote: string;
  targetMaterialId: string;
  reason: string;
  probability: number;
  feedback: "useful" | "not_related" | null;
}

export async function listConnectionsForMaterial(
  visitorId: string,
  materialId: string,
): Promise<ConnectionView[]> {
  const db = getDbClient();
  const { data: ideasRows, error: ideasErr } = await db
    .from("ideas")
    .select("id, material_id, title, explanation, source_quote")
    .eq("visitor_id", visitorId);
  if (ideasErr) throw new Error(`Could not load ideas: ${ideasErr.message}`);

  const ideaMap = new Map(
    (ideasRows ?? []).map((row) => {
      const r = row as {
        id: string;
        material_id: string;
        title: string;
        explanation: string;
        source_quote: string;
      };
      return [r.id, r];
    }),
  );

  const sourceIds = [...ideaMap.values()]
    .filter((i) => i.material_id === materialId)
    .map((i) => i.id);
  if (sourceIds.length === 0) return [];

  const { data: linkRows, error: linkErr } = await db
    .from("links")
    .select("id, source_idea_id, target_idea_id, probability, reason, feedback")
    .eq("visitor_id", visitorId)
    .in("source_idea_id", sourceIds)
    .order("probability", { ascending: false })
    .limit(2);
  if (linkErr) throw new Error(`Could not load connections: ${linkErr.message}`);

  const views: ConnectionView[] = [];
  for (const row of linkRows ?? []) {
    const l = row as {
      id: string;
      source_idea_id: string;
      target_idea_id: string;
      probability: number;
      reason: string;
      feedback: "useful" | "not_related" | null;
    };
    const src = ideaMap.get(l.source_idea_id);
    const dst = ideaMap.get(l.target_idea_id);
    if (!src || !dst) continue;
    views.push({
      id: l.id,
      sourceQuote: src.source_quote,
      targetTitle: dst.title,
      targetQuote: dst.source_quote,
      targetMaterialId: dst.material_id,
      reason: l.reason,
      probability: l.probability,
      feedback: l.feedback,
    });
  }
  return views;
}

export async function generateConnectionsForMaterial(
  visitorId: string,
  material: { id: string; title: string; extractedText: string },
): Promise<ConnectionView[]> {
  const db = getDbClient();

  const { data: initialIdeas, error: matErr } = await db
    .from("ideas")
    .select("id, material_id, title, explanation, source_quote")
    .eq("visitor_id", visitorId)
    .eq("material_id", material.id);
  if (matErr) throw new Error(`Could not check ideas: ${matErr.message}`);
  let matIdeas = initialIdeas;

  // Ensure the current material has at least one anchor idea so Connects to works immediately.
  if (!matIdeas || matIdeas.length === 0) {
    const firstSentence =
      material.extractedText
        .split(/(?<=[.!?।])\s+/)
        .map((s) => s.trim())
        .find((s) => s.length >= 15) ?? material.extractedText.slice(0, 180);
    const { data: created, error: insErr } = await db
      .from("ideas")
      .insert({
        visitor_id: visitorId,
        material_id: material.id,
        title: material.title,
        explanation: firstSentence,
        source_quote: firstSentence,
      })
      .select("id, material_id, title, explanation, source_quote");
    if (insErr) throw new Error(`Could not create anchor idea: ${insErr.message}`);
    matIdeas = created ?? [];
  }

  const { data: pastRows, error: pastErr } = await db
    .from("ideas")
    .select("id, material_id, title, explanation, source_quote, created_at")
    .eq("visitor_id", visitorId)
    .neq("material_id", material.id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (pastErr) throw new Error(`Could not load past ideas: ${pastErr.message}`);

  const candidates = (pastRows ?? []).map((row) => {
    const r = row as { id: string; title: string; explanation: string; source_quote: string };
    return { id: r.id, label: `${r.title} — ${r.explanation}`, raw: r };
  });
  if (candidates.length === 0) return [];

  const createdLinks: Array<{
    source_idea_id: string;
    target_idea_id: string;
    probability: number;
    reason: string;
  }> = [];

  for (const ideaRow of matIdeas.slice(0, 3)) {
    const idea = ideaRow as { id: string; title: string; explanation: string };
    const match = await matchRelatedIdea({
      newIdeaTitle: idea.title,
      newIdeaExplanation: idea.explanation,
      candidates: candidates.map(({ id, label }) => ({ id, label })),
    });
    if (match.choice === "none" || match.topProbability < DEFAULT_LINK_THRESHOLD) {
      continue;
    }
    const target = candidates.find((c) => c.id === match.choice);
    if (!target) continue;
    const reason = await explainIdeaConnection(
      `${idea.title}: ${idea.explanation}`,
      `${target.raw.title}: ${target.raw.explanation}`,
    );
    createdLinks.push({
      source_idea_id: idea.id,
      target_idea_id: target.id,
      probability: match.topProbability,
      reason,
    });
  }

  if (createdLinks.length > 0) {
    const topTwo = createdLinks
      .sort((a, b) => b.probability - a.probability)
      .slice(0, 2);
    const { error: saveErr } = await db.from("links").insert(
      topTwo.map((l) => ({ visitor_id: visitorId, ...l })),
    );
    if (saveErr) throw new Error(`Could not save links: ${saveErr.message}`);
  }

  return listConnectionsForMaterial(visitorId, material.id);
}

export async function recordLinkFeedback(
  visitorId: string,
  linkId: string,
  feedback: "useful" | "not_related",
): Promise<boolean> {
  const db = getDbClient();
  const { data, error } = await db
    .from("links")
    .update({ feedback })
    .eq("visitor_id", visitorId)
    .eq("id", linkId)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`Could not save feedback: ${error.message}`);
  return Boolean(data);
}
