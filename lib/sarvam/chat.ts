import { z } from "zod";
import { evidenceLines, numbered } from "../evidence";
import {
  AI_NOTE_DRAFT_SYSTEM,
  CONNECT_REASON_SYSTEM,
  PAPER_SUMMARY_SYSTEM,
  PROMPT_VERSIONS,
  QUIZ_GEN_SYSTEM,
  STUDY_CHECK,
} from "../prompts/versions";
import { reportFailure } from "../server-failure";
import { isMockAiEnabled, logSarvamCall, SarvamError } from "./client";
import { CHAT_MODEL, runSarvam105bJson, strictFormat, strictObject } from "./structured";
import { askYesNo } from "./yes-no";
import {
  mockNoteDraft,
  mockPaperSummary,
  mockQuiz,
} from "./mocks/chat";

export { CHAT_MODEL };
const MAX_CHAT_PASSAGE_CHARS = 3000;
const MAX_MATERIAL_CHARS = 12_000;

export const aiNoteDraftSchema = z.object({
  title: z.string().min(1).max(160),
  explanation: z.string().min(1).max(2000),
  source_quote: z.string().min(1).max(1000),
});
export type AiNoteDraftResult = z.infer<typeof aiNoteDraftSchema>;

const quizItem = z.object({
  question: z.string().trim().min(1),
  reference_answer: z.string().trim().min(1),
  key_points: z.array(z.string()).transform((points) =>
    points.map((point) => point.trim().slice(0, 240)).filter((point) => point.length >= 3).slice(0, 3)),
  line: z.number().int(),
});
// The model can leave a slot blank. Drop that one and keep the rest.
const slot = quizItem.nullable().catch(null);
const quizGenSchema = z.object({ first: slot, second: slot, third: slot });
export interface QuizGenResult {
  refused: boolean;
  questions: Array<Omit<z.infer<typeof quizItem>, "line"> & { source_quote: string }>;
}

const quizItemFormat = strictObject({
  question: { type: "string" }, reference_answer: { type: "string" },
  key_points: { type: "array", minItems: 1, maxItems: 3, items: { type: "string" } }, line: { type: "integer" },
});
// Three named slots. With a plain list the model often stopped after one question.
const quizFormat = strictFormat("recall_quiz", { first: quizItemFormat, second: quizItemFormat, third: quizItemFormat });

export const paperSummarySchema = z.object({
  problem: z.string().min(1),
  method: z.string().min(1),
  results: z.string().min(1),
  limitations: z.string().min(1),
});
export type PaperSummaryResult = z.infer<typeof paperSummarySchema>;

const connectReasonSchema = z.object({ reason: z.string().min(1).max(280) });

export async function draftAiNote(params: {
  passage: string;
  chatSummary: string;
}): Promise<AiNoteDraftResult & { promptVersion: string }> {
  if (isMockAiEnabled()) {
    logSarvamCall({ service: "sarvam", model: CHAT_MODEL, latencyMs: 6, status: "mock" });
    return { ...mockNoteDraft(params.passage), promptVersion: PROMPT_VERSIONS.aiNoteDraft };
  }
  const lines = evidenceLines(params.passage.slice(0, MAX_CHAT_PASSAGE_CHARS));
  const data = `<PASSAGE>\n${numbered(lines)}\n</PASSAGE>\n\n<CHAT>\n${params.chatSummary.slice(0, 2000)}\n</CHAT>`;
  const { title, explanation, line } = await runSarvam105bJson(AI_NOTE_DRAFT_SYSTEM, data,
    aiNoteDraftSchema.omit({ source_quote: true }).extend({ line: z.number().int() }), 700,
    strictFormat("study_note", { title: { type: "string" }, explanation: { type: "string" }, line: { type: "integer" } }),
    undefined, null);
  const source_quote = lines[line - 1];
  if (!source_quote) throw new SarvamError("The note named no line.", 502, false, "invalid_answer");
  return { title, explanation, source_quote, promptVersion: PROMPT_VERSIONS.aiNoteDraft };
}

export async function generateGroundedQuiz(
  materialText: string,
): Promise<QuizGenResult & { promptVersion: string }> {
  if (isMockAiEnabled()) {
    logSarvamCall({ service: "sarvam", model: CHAT_MODEL, latencyMs: 8, status: "mock" });
    return { ...mockQuiz(materialText), promptVersion: PROMPT_VERSIONS.quizGen };
  }
  const lines = evidenceLines(materialText.slice(0, MAX_MATERIAL_CHARS));
  // Prism judges the page while 105B writes, so the writer has no reason to give up.
  const [{ study }, written] = await Promise.all([
    askYesNo({ text: lines.join(" ").slice(0, 4000) }, { study: STUDY_CHECK }, { timeoutMs: 8000, maxRetries: 1 }),
    writeQuiz(lines).catch((err: unknown) => ({ err })),
  ]);
  const promptVersion = PROMPT_VERSIONS.quizGen;
  if (study < 0.5) return { refused: true, questions: [], promptVersion };
  if ("err" in written) throw written.err;
  return { refused: false, questions: written, promptVersion };
}

async function writeQuiz(lines: string[]): Promise<QuizGenResult["questions"]> {
  const first = await quizAttempt(lines).catch((err: unknown) => {
    if (!(err instanceof SarvamError) || err.status !== 502) throw err;
    reportFailure("quiz retry", err, "Trying the quiz again.");
    return [];
  });
  if (first.length === 3) return first;
  const second = await quizAttempt(lines).catch((err: unknown) => {
    if (!first.length) throw err;
    reportFailure("quiz second try", err, "Keeping the first questions.");
    return [];
  });
  return first.length > second.length ? first : second;
}

async function quizAttempt(lines: string[]): Promise<QuizGenResult["questions"]> {
  const slots = await runSarvam105bJson(QUIZ_GEN_SYSTEM, numbered(lines), quizGenSchema, 1600, quizFormat, undefined, null);
  const asked = new Set<string>();
  return [slots.first, slots.second, slots.third].flatMap((item) => {
    const source_quote = item && lines[item.line - 1];
    if (!item || !source_quote || asked.has(item.question.toLowerCase())) return [];
    asked.add(item.question.toLowerCase());
    const { question, reference_answer, key_points } = item;
    return [{ question, reference_answer, key_points, source_quote }];
  });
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
