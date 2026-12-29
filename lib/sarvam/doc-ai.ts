import { z } from "zod";
import {
  callSarvamJson,
  getSarvamApiKey,
  isMockAiEnabled,
  logSarvamCall,
  SARVAM_BASE_URL,
  SarvamError,
} from "./client";
import { MOCK_DOC_AI_TEXT } from "./mocks/doc-ai";
import { MAX_PDF_PAGES } from "../image-server";
import { languages } from "../languages";

export const DOC_AI_MODEL = "sarvam-vision-v1";
export const SUPPORTED_LANGUAGES = languages;
export type DocLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const MIN_READABLE_CHARS = 20;
const JOB_ID_PATTERN = /^[a-zA-Z0-9-]{4,80}$/;

const parseStartSchema = z.object({
  job_id: z.string().min(1),
  status: z.string().min(1),
});

const jobStatusSchema = z.object({
  job_id: z.string().min(1),
  status: z.enum([
    "pending",
    "accepted",
    "running",
    "completed",
    "partially_completed",
    "failed",
    "rejected",
  ]),
});

const blockSchema = z.object({
  text: z.string().optional(),
  reading_order: z.number().optional(),
});

const pageSchema = z.object({
  page_number: z.number().optional(),
  blocks: z.array(blockSchema).optional(),
});

export const parseResultsSchema = z.object({
  job_id: z.string().min(1),
  status: z.string().min(1),
  documents: z.array(z.object({ pages: z.array(pageSchema).optional() })).optional(),
});

export type ParseResults = z.infer<typeof parseResultsSchema>;

export function isSupportedLanguage(value: string): value is DocLanguage {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

export function isValidJobId(jobId: string): boolean {
  return JOB_ID_PATTERN.test(jobId);
}

export function countNonWhitespace(text: string): number {
  return text.replace(/\s+/g, "").length;
}

export function extractTextFromResults(results: ParseResults): {
  text: string;
  pageCount: number;
} {
  const pageTexts: string[] = [];
  for (const doc of results.documents ?? []) {
    const pages = [...(doc.pages ?? [])].sort(
      (a, b) => (a.page_number ?? 0) - (b.page_number ?? 0),
    );
    for (const page of pages) {
      const blocks = [...(page.blocks ?? [])].sort(
        (a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0),
      );
      const lines = blocks
        .map((block) => block.text?.trim() ?? "")
        .filter((line) => line.length > 0);
      if (lines.length > 0) pageTexts.push(lines.join("\n"));
    }
  }
  return { text: pageTexts.join("\n\n").trim(), pageCount: pageTexts.length };
}

export async function startParseJob(
  file: {
    bytes: Uint8Array;
    mimeType: "image/jpeg" | "image/png" | "application/pdf";
    filename: string;
  },
  language: DocLanguage,
): Promise<{ jobId: string; status: string }> {
  if (isMockAiEnabled()) {
    if (!Object.hasOwn(MOCK_DOC_AI_TEXT, language)) {
      throw new SarvamError("Only English and Hindi have offline document samples.", 400, false);
    }
    logSarvamCall({ service: "sarvam", model: DOC_AI_MODEL, latencyMs: 5, status: "mock" });
    return { jobId: `mock-${language}`, status: "pending" };
  }

  const apiKey = getSarvamApiKey();
  const data = await callSarvamJson({
    model: DOC_AI_MODEL,
    url: `${SARVAM_BASE_URL}/doc-ai/v1/job/parse`,
    schema: parseStartSchema,
    makeInit: () => {
      const form = new FormData();
      form.append("file", new Blob([new Uint8Array(file.bytes)], { type: file.mimeType }), file.filename);
      form.append("language", language);
      form.append("output_format", "json");
      return { method: "POST", headers: { "api-subscription-key": apiKey }, body: form };
    },
  });

  return { jobId: data.job_id, status: data.status };
}

export type JobOutcome =
  | { status: "processing" }
  | { status: "completed"; text: string; pageCount: number }
  | { status: "unreadable"; message: string }
  | { status: "failed"; message: string };

export async function getParseJobOutcome(jobId: string): Promise<JobOutcome> {
  if (!isValidJobId(jobId)) throw new SarvamError("Invalid job id.", 400, false);

  if (isMockAiEnabled()) {
    if (jobId !== "mock-en-IN" && jobId !== "mock-hi-IN") {
      throw new SarvamError("Unknown mock job id.", 404, false);
    }
    const lang = jobId === "mock-hi-IN" ? "hi-IN" : "en-IN";
    logSarvamCall({ service: "sarvam", model: DOC_AI_MODEL, latencyMs: 5, status: "mock" });
    return { status: "completed", text: MOCK_DOC_AI_TEXT[lang], pageCount: 1 };
  }

  const apiKey = getSarvamApiKey();
  const headers = { "api-subscription-key": apiKey };
  const statusData = await callSarvamJson({
    model: DOC_AI_MODEL,
    url: `${SARVAM_BASE_URL}/doc-ai/v1/job/${encodeURIComponent(jobId)}/status`,
    schema: jobStatusSchema,
    makeInit: () => ({ method: "GET", headers }),
  });

  if (
    statusData.status === "pending" ||
    statusData.status === "accepted" ||
    statusData.status === "running"
  ) {
    return { status: "processing" };
  }
  if (statusData.status === "failed" || statusData.status === "rejected") {
    return {
      status: "failed",
      message: "Sarvam could not read this photo. Please try a clearer image.",
    };
  }

  const results = await callSarvamJson({
    model: DOC_AI_MODEL,
    url: `${SARVAM_BASE_URL}/doc-ai/v1/job/${encodeURIComponent(jobId)}/results`,
    schema: parseResultsSchema,
    makeInit: () => ({ method: "GET", headers }),
  });

  const { text, pageCount } = extractTextFromResults(results);
  if (pageCount > MAX_PDF_PAGES) {
    return {
      status: "failed",
      message: `This PDF has ${pageCount} pages. The limit is ${MAX_PDF_PAGES} pages.`,
    };
  }
  if (countNonWhitespace(text) < MIN_READABLE_CHARS) {
    return {
      status: "unreadable",
      message: "This page looks blurry or nearly empty. Please take a clearer photo.",
    };
  }
  return { status: "completed", text, pageCount };
}
