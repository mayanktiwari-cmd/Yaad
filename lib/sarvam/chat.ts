import { readingContext } from "../reading-context";
import { z } from "zod";
import {
  AI_NOTE_DRAFT_SYSTEM,
  CONNECT_REASON_SYSTEM,
  PAPER_SUMMARY_SYSTEM,
  PROMPT_VERSIONS,
  QUIZ_GEN_SYSTEM,
  SIDE_CHAT_SYSTEM,
} from "../prompts/versions";
import { isMockAiEnabled, logSarvamCall, SarvamError } from "./client";
import { CHAT_MODEL, runSarvam105bJson } from "./structured";
import {
  mockNoteDraft,
  mockPaperSummary,
  mockQuiz,
  mockSideChat,
} from "./mocks/chat";

export { CHAT_MODEL };
const MAX_CHAT_PASSAGE_CHARS = 3000;
const MAX_MATERIAL_CHARS = 12_000;

export const sideChatResultSchema = z.object({
  answer: z.string().trim().min(1).max(16000).refine((text) =>
    /[\p{L}\p{N}]/u.test(text) && !/^(?:(?:step|answer)\s*\d*[:.)]?\s*(?:\.{3}|…)\s*)+$/i.test(text)),
  cited_source: z.string().nullable().default(null),
  supported: z.boolean(),
});
export type SideChatResult = z.infer<typeof sideChatResultSchema>;

export const aiNoteDraftSchema = z.object({
  title: z.string().min(1).max(160),
  explanation: z.string().min(1).max(2000),
  source_quote: z.string().min(1).max(1000),
});
export type AiNoteDraftResult = z.infer<typeof aiNoteDraftSchema>;

export const quizGenSchema = z.object({
  refused: z.boolean(),
  reason: z.string().default(""),
  questions: z
    .array(
      z.object({
        question: z.string().min(1),
        reference_answer: z.string().min(1),
        source_quote: z.string().min(1),
      }),
    )
    .max(5),
});
export type QuizGenResult = z.infer<typeof quizGenSchema>;

export const paperSummarySchema = z.object({
  problem: z.string().min(1),
  method: z.string().min(1),
  results: z.string().min(1),
  limitations: z.string().min(1),
});
export type PaperSummaryResult = z.infer<typeof paperSummarySchema>;

const connectReasonSchema = z.object({ reason: z.string().min(1).max(280) });

export async function askSideChat(params: {
  passage: string;
  materialExcerpt: string;
  question: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  pastSnippets: Array<{ title: string; excerpt: string }>;
}): Promise<SideChatResult & { promptVersion: string }> {
  if (isMockAiEnabled()) {
    logSarvamCall({ service: "sarvam", model: CHAT_MODEL, latencyMs: 8, status: "mock" });
    return { ...mockSideChat(params), promptVersion: PROMPT_VERSIONS.sideChat };
  }

  const context = readingContext(params.materialExcerpt, params.question);
  const past = params.pastSnippets.slice(0, 3);
  const reading = JSON.stringify({
    ...context,
    selection: params.passage.slice(0, MAX_CHAT_PASSAGE_CHARS),
    earlierReadings: past.map((p) => ({ title: p.title, excerpt: p.excerpt.slice(0, 700) })),
    history: params.history.slice(-6).map((m) => ({ role: m.role, content: m.content.slice(0, 800) })),
  });
  const question = params.question.slice(0, 600).trim();
  const data = `<reading>\n${reading}\n</reading>\n\n${question}`;
  const format = {
    type: "json_schema",
    json_schema: {
      name: "reading_answer", strict: true,
      schema: {
        type: "object", additionalProperties: false,
        properties: {
          supported: { type: "boolean" },
          cited_source: { type: ["string", "null"] },
          answer: { type: "string" },
        },
        required: ["supported", "cited_source", "answer"],
      },
    },
  };
  const response = sideChatResultSchema.refine(({ answer }) =>
    answer.toLowerCase() !== question.toLowerCase());
  const complete = (prompt: string) => runSarvam105bJson(prompt, data, response, 1600, format, 18000);
  const result = await complete(SIDE_CHAT_SYSTEM).catch((err: unknown) => {
    if (!(err instanceof SarvamError) || (!err.retryable && err.status !== 502)) throw err;
    return complete(SIDE_CHAT_SYSTEM + "\nAnswer the specific student question directly in complete sentences.");
  });
  const labels = [
    context.partial && "*Based on selected sections of a long document.*",
    !result.supported && "*Includes context beyond your reading · No web search.*",
  ].filter(Boolean);
  return {
    ...result,
    answer: [...labels, result.answer].join("\n\n"),
    cited_source: past.find((p) => p.title === result.cited_source)?.title ?? null,
    promptVersion: PROMPT_VERSIONS.sideChat,
  };
}

export async function draftAiNote(params: {
  passage: string;
  chatSummary: string;
}): Promise<AiNoteDraftResult & { promptVersion: string }> {
  if (isMockAiEnabled()) {
    logSarvamCall({ service: "sarvam", model: CHAT_MODEL, latencyMs: 6, status: "mock" });
    return { ...mockNoteDraft(params.passage), promptVersion: PROMPT_VERSIONS.aiNoteDraft };
  }
  const data = `<PASSAGE>\n${params.passage.slice(0, MAX_CHAT_PASSAGE_CHARS)}\n</PASSAGE>\n\n<CHAT>\n${params.chatSummary.slice(0, 2000)}\n</CHAT>`;
  const result = await runSarvam105bJson(AI_NOTE_DRAFT_SYSTEM, data, aiNoteDraftSchema, 500);
  return { ...result, promptVersion: PROMPT_VERSIONS.aiNoteDraft };
}

export async function generateGroundedQuiz(
  materialText: string,
): Promise<QuizGenResult & { promptVersion: string }> {
  if (isMockAiEnabled()) {
    logSarvamCall({ service: "sarvam", model: CHAT_MODEL, latencyMs: 8, status: "mock" });
    return { ...mockQuiz(materialText), promptVersion: PROMPT_VERSIONS.quizGen };
  }
  const data = `<MATERIAL>\n${materialText.slice(0, MAX_MATERIAL_CHARS)}\n</MATERIAL>`;
  const result = await runSarvam105bJson(QUIZ_GEN_SYSTEM, data, quizGenSchema, 900);
  return { ...result, promptVersion: PROMPT_VERSIONS.quizGen };
}

export async function summarizePaperText(text: string): Promise<{
  summary: PaperSummaryResult;
  isPartial: boolean;
  promptVersion: string;
}> {
  const isPartial = text.length > MAX_MATERIAL_CHARS;
  if (isMockAiEnabled()) {
    logSarvamCall({ service: "sarvam", model: CHAT_MODEL, latencyMs: 7, status: "mock" });
    return {
      summary: mockPaperSummary(),
      isPartial,
      promptVersion: PROMPT_VERSIONS.paperSummary,
    };
  }
  const data = `<PAPER_TEXT>\n${text.slice(0, MAX_MATERIAL_CHARS)}\n</PAPER_TEXT>`;
  const summary = await runSarvam105bJson(PAPER_SUMMARY_SYSTEM, data, paperSummarySchema, 700);
  return { summary, isPartial, promptVersion: PROMPT_VERSIONS.paperSummary };
}

export async function explainIdeaConnection(
  ideaA: string,
  ideaB: string,
): Promise<string> {
  if (isMockAiEnabled()) {
    logSarvamCall({ service: "sarvam", model: CHAT_MODEL, latencyMs: 4, status: "mock" });
    return "Both passages show how spaced retrieval reinforces long-term memory.";
  }
  const data = `<IDEA_A>\n${ideaA.slice(0, 500)}\n</IDEA_A>\n\n<IDEA_B>\n${ideaB.slice(0, 500)}\n</IDEA_B>`;
  const result = await runSarvam105bJson(CONNECT_REASON_SYSTEM, data, connectReasonSchema, 150);
  return result.reason;
}
