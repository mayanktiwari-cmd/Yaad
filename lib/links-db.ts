import { discoveryQuote } from "./discovery";
import { z } from "zod";
import { checkAndRecordUsage } from "./usage-db";
import { DataFailure } from "./server-failure";
import { getDbClient } from "./db";
import { explainIdeaConnection } from "./sarvam/chat";
import { DEFAULT_LINK_THRESHOLD, matchRelatedIdea } from "./sarvam/prism";

export interface ConnectionView {
  id: string;
  needsReview: boolean;
  sourceQuote: string;
  targetTitle: string;
  targetQuote: string;
  targetMaterialId: string;
  reason: string;
  probability: number;
  feedback: "useful" | "not_related" | null;
}

export async function listConnectionsForMaterial(visitorId: string, materialId: string): Promise<ConnectionView[]> {
  const { data, error } = await getDbClient().rpc("reading_links", {
    p_owner: visitorId, p_current: materialId,
  });
  if (error) throw new DataFailure("Read connections", error.code);
  return z.array(z.object({
    id: z.uuid(), sourceQuote: z.string(), targetTitle: z.string(), targetQuote: z.string(),
    targetMaterialId: z.uuid(), reason: z.string(), probability: z.number(), needsReview: z.boolean(),
    feedback: z.enum(["useful", "not_related"]).nullable(),
  })).max(2).parse(data);
}

export async function generateConnectionsForMaterial(
  owner: string,
  material: { id: string; title: string; extractedText: string },
  automatic: boolean,
): Promise<ConnectionView[]> {
  const db = getDbClient();
  if (automatic) {
    const claimed = await db.from("materials").update({ discovery_pending: false })
      .eq("visitor_id", owner).eq("id", material.id).eq("discovery_pending", true)
      .eq("is_demo", false).select("id").maybeSingle();
    if (claimed.error) throw new DataFailure("Claim discovery", claimed.error.code);
    if (!claimed.data) return listConnectionsForMaterial(owner, material.id);
  }
  const existing = await listConnectionsForMaterial(owner, material.id);
  if (existing.length) return existing;
  const { data, error } = await db.rpc("connection_candidates", {
    p_owner: owner, p_current: material.id,
  });
  if (error) throw new DataFailure("Find candidates", error.code);
  const past = z.array(z.object({ id: z.uuid(), title: z.string(), quote: z.string() })).max(100).parse(data);
  if (!past.length) return [];

  // Send compact labels, never database IDs. Only the server resolves the chosen item.
  const candidates = past.map((item, i) => ({ id: "idea_" + i, label: item.title.slice(0, 70) + " — " + item.quote }));
  const sources = [discoveryQuote(material.extractedText, past)];
  if (!automatic) {
    const ideas = await db.from("ideas").select("source_quote")
      .eq("visitor_id", owner).eq("material_id", material.id).order("created_at", { ascending: false }).limit(2);
    if (ideas.error) throw new DataFailure("Reading ideas", ideas.error.code);
    for (const idea of z.array(z.object({ source_quote: z.string() })).parse(ideas.data)) {
      const quote = idea.source_quote.slice(0, 480).trim();
      if (quote && material.extractedText.includes(quote) && !sources.includes(quote)) sources.unshift(quote);
    }
  }
  await checkAndRecordUsage(owner, "connects_to");
  const matches = await Promise.all(sources.slice(0, 2).map(async first => {
    const match = await matchRelatedIdea({
      newIdeaTitle: material.title, newIdeaExplanation: first, candidates,
    });
    const target = past[candidates.findIndex(item => item.id === match.choice)];
    if (!target || match.topProbability < DEFAULT_LINK_THRESHOLD) return null;
    const reason = await explainIdeaConnection(first, target.quote);
    return { first, target, reason, score: match.topProbability };
  }));
  for (const match of matches) {
    if (!match) continue;
    const saved = await db.rpc("save_connection", {
      p_owner: owner, p_source: material.id, p_target: match.target.id,
      p_first: match.first, p_second: match.target.quote, p_score: match.score, p_reason: match.reason,
    });
    if (saved.error) throw new DataFailure("Save connection", saved.error.code);
  }
  return listConnectionsForMaterial(owner, material.id);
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
