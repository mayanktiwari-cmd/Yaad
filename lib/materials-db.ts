import { z } from "zod";
import { getDbClient } from "./db";
import {
  deriveMaterialTitle,
  isUuid,
  materialRowSchema,
  toMaterialSummary,
  type MaterialSummary,
} from "./materials";

export async function listMaterialsForVisitor(
  visitorId: string,
): Promise<MaterialSummary[]> {
  const db = getDbClient();
  const { data, error } = await db
    .from("materials")
    .select("id, visitor_id, title, source_type, language, extracted_text, created_at")
    .eq("visitor_id", visitorId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    throw new Error(`Could not load library: ${error.message}`);
  }
  const rows = z.array(materialRowSchema).parse(data ?? []);
  return rows.map(toMaterialSummary);
}

export async function getMaterialForVisitor(
  visitorId: string,
  id: string,
): Promise<MaterialSummary | null> {
  if (!isUuid(id)) return null;
  const db = getDbClient();
  const { data, error } = await db
    .from("materials")
    .select("id, visitor_id, title, source_type, language, extracted_text, created_at")
    .eq("visitor_id", visitorId)
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load material: ${error.message}`);
  }
  if (!data) return null;
  return toMaterialSummary(materialRowSchema.parse(data));
}

export async function insertMaterialForVisitor(
  visitorId: string,
  input: {
    title?: string;
    sourceType: "image" | "pdf" | "arxiv";
    language: "en-IN" | "hi-IN";
    extractedText: string;
  },
): Promise<MaterialSummary> {
  const db = getDbClient();
  const title = input.title?.trim() || deriveMaterialTitle(input.extractedText);
  const { data, error } = await db
    .from("materials")
    .insert({
      visitor_id: visitorId,
      title,
      source_type: input.sourceType,
      language: input.language,
      extracted_text: input.extractedText,
    })
    .select("id, visitor_id, title, source_type, language, extracted_text, created_at")
    .single();

  if (error) {
    throw new Error(`Could not save material: ${error.message}`);
  }
  return toMaterialSummary(materialRowSchema.parse(data));
}
