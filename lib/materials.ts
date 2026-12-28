import { z } from "zod";
import { languages } from "./languages";

export const SOURCE_TYPES = ["image", "pdf", "arxiv"] as const;
export const MATERIAL_LANGUAGES = languages;
export const MAX_TITLE_LENGTH = 160;
export const MAX_TEXT_LENGTH = 100_000;

export const paperSummaryValueSchema = z.object({
  problem: z.string(),
  method: z.string(),
  results: z.string(),
  limitations: z.string(),
});
export type PaperSummaryValue = z.infer<typeof paperSummaryValueSchema>;

export const createMaterialSchema = z.object({
  title: z.string().trim().min(1).max(MAX_TITLE_LENGTH).optional(),
  sourceType: z.enum(SOURCE_TYPES).default("image"),
  language: z.enum(MATERIAL_LANGUAGES).default("en-IN"),
  extractedText: z.string().trim().min(1).max(MAX_TEXT_LENGTH),
  pageCount: z.number().int().min(1).max(50).optional(),
  arxivId: z.string().trim().min(1).max(40).optional(),
});

export const materialRowSchema = z.object({
  id: z.string().uuid(),
  visitor_id: z.string().min(1),
  title: z.string().min(1),
  source_type: z.enum(SOURCE_TYPES),
  language: z.enum(MATERIAL_LANGUAGES),
  extracted_text: z.string().min(1),
  summary_json: paperSummaryValueSchema.nullable().optional(),
  summary_partial: z.boolean().optional(),
  arxiv_id: z.string().nullable().optional(),
  discovery_pending: z.boolean().optional(),
  is_demo: z.boolean().optional(),
  page_count: z.number().optional(),
  original_mime: z.enum(["application/pdf", "image/jpeg", "image/png"]).nullish(),
  created_at: z.string().min(1),
});

export type MaterialRow = z.infer<typeof materialRowSchema>;

export interface MaterialSummary {
  id: string;
  title: string;
  sourceType: (typeof SOURCE_TYPES)[number];
  language: (typeof MATERIAL_LANGUAGES)[number];
  extractedText: string;
  summary: PaperSummaryValue | null;
  summaryPartial: boolean;
  arxivId: string | null;
  discoveryPending?: boolean;
  isDemo: boolean;
  pageCount: number;
  originalMime?: string | null;
  createdAt: string;
}

export function deriveMaterialTitle(text: string): string {
  const firstLine =
    text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? "Untitled page";
  const cleaned = firstLine.replace(/\s+/g, " ");
  if (cleaned.length <= 60) return cleaned;
  const prefix = cleaned.slice(0, 57).replace(/[\uD800-\uDBFF]$/, "");
  const boundary = prefix.lastIndexOf(" ");
  return (boundary > 25 ? prefix.slice(0, boundary) : prefix).trimEnd() + "...";
}

export function toMaterialSummary(row: MaterialRow): MaterialSummary {
  return {
    id: row.id,
    title: row.title,
    sourceType: row.source_type,
    language: row.language,
    extractedText: row.extracted_text,
    summary: row.summary_json ?? null,
    summaryPartial: row.summary_partial ?? false,
    arxivId: row.arxiv_id ?? null,
    discoveryPending: row.discovery_pending && !row.is_demo,
    isDemo: row.is_demo ?? false,
    pageCount: row.page_count ?? 1,
    originalMime: row.original_mime ?? null,
    createdAt: row.created_at,
  };
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value,
  );
}

export type MaterialOption = Pick<MaterialSummary, "id" | "title">;
