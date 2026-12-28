import { DataFailure } from "./server-failure";
import { z } from "zod";
import { getDbClient } from "./db";
import {
  deriveMaterialTitle,
  isUuid,
  materialRowSchema,
  toMaterialSummary,
  type MaterialSummary,
  type MaterialOption,
  type PaperSummaryValue,
} from "./materials";

const MATERIAL_COLUMNS =
  "id, visitor_id, title, source_type, language, extracted_text, summary_json, summary_partial, arxiv_id, is_demo, page_count, original_mime, discovery_pending, created_at";

export async function listMaterialOptions(visitorId: string): Promise<MaterialOption[]> {
  const { data, error } = await getDbClient()
    .from("materials")
    .select("id, title")
    .eq("visitor_id", visitorId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new DataFailure("Could not load page titles", error.code);
  return z.array(materialRowSchema.pick({ id: true, title: true })).parse(data ?? []);
}

export async function listMaterialsForVisitor(
  visitorId: string,
  searchQuery?: string,
): Promise<MaterialSummary[]> {
  const db = getDbClient();
  const { data, error } = await db
    .from("materials")
    .select(MATERIAL_COLUMNS)
    .eq("visitor_id", visitorId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw new DataFailure("Could not load library", error.code);
  const items = z.array(materialRowSchema).parse(data ?? []).map(toMaterialSummary);
  const q = searchQuery?.trim().toLowerCase() ?? "";
  if (!q) return items;

  const noteMatches = new Set<string>();
  const { data: noteRows, error: noteErr } = await db
    .from("notes")
    .select("material_id, title, body, source_quote")
    .eq("visitor_id", visitorId);
  if (noteErr) throw new DataFailure("Could not search notes", noteErr.code);

  for (const row of noteRows ?? []) {
    const rec = row as { material_id?: string | null; title?: string; body?: string; source_quote?: string };
    const hay = `${rec.title ?? ""} ${rec.body ?? ""} ${rec.source_quote ?? ""}`.toLowerCase();
    if (rec.material_id && hay.includes(q)) {
      noteMatches.add(rec.material_id);
    }
  }

  return items.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.extractedText.toLowerCase().includes(q) ||
      noteMatches.has(item.id),
  );
}

export async function getMaterialForVisitor(
  visitorId: string,
  id: string,
): Promise<MaterialSummary | null> {
  if (!isUuid(id)) return null;
  const db = getDbClient();
  const { data, error } = await db
    .from("materials")
    .select(MATERIAL_COLUMNS)
    .eq("visitor_id", visitorId)
    .eq("id", id)
    .maybeSingle();

  if (error) throw new DataFailure("Could not load material", error.code);
  if (!data) return null;
  return toMaterialSummary(materialRowSchema.parse(data));
}

export async function insertMaterialForVisitor(
  visitorId: string,
  input: {
    original?: { id: string; mime: string };
    title?: string;
    sourceType: "image" | "pdf" | "arxiv";
    language: MaterialSummary["language"];
    extractedText: string;
    pageCount?: number;
    arxivId?: string;
    isDemo?: boolean;
    summary?: PaperSummaryValue;
    summaryPartial?: boolean;
  },
): Promise<MaterialSummary> {
  const db = getDbClient();
  const title = input.title?.trim() || deriveMaterialTitle(input.extractedText);
  const { data, error } = await db
    .from("materials")
    .insert({
      visitor_id: visitorId,
      ...(input.original && { id: input.original.id, original_mime: input.original.mime }),
      title,
      source_type: input.sourceType,
      language: input.language,
      extracted_text: input.extractedText,
      page_count: input.pageCount ?? 1,
      arxiv_id: input.arxivId ?? null,
      is_demo: input.isDemo ?? false,
      summary_json: input.summary ?? null,
      summary_partial: input.summaryPartial ?? false,
    })
    .select(MATERIAL_COLUMNS)
    .single();

  if (error) throw new DataFailure("Could not save material", error.code);
  return toMaterialSummary(materialRowSchema.parse(data));
}

export async function updateMaterialSummaryForVisitor(
  visitorId: string,
  id: string,
  summary: PaperSummaryValue,
  summaryPartial: boolean,
): Promise<MaterialSummary> {
  const db = getDbClient();
  const { data, error } = await db
    .from("materials")
    .update({ summary_json: summary, summary_partial: summaryPartial })
    .eq("visitor_id", visitorId)
    .eq("id", id)
    .select(MATERIAL_COLUMNS)
    .single();

  if (error) throw new DataFailure("Could not save summary", error.code);
  return toMaterialSummary(materialRowSchema.parse(data));
}
