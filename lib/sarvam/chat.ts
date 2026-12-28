import { z } from "zod";
import { evidenceLines, numbered } from "../evidence";
import { labelledBlocks, type Block } from "../labelled";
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
import { CHAT_MODEL, complete105b, runSarvam105bJson, strictFormat } from "./structured";
import { askYesNo } from "./yes-no";
import {
  mockNoteDraft,
  mockPaperSummary,
  mockQuiz,
} from "./mocks/chat";

export { CHAT_MODEL };
const MAX_CHAT_PASSAGE_CHARS = 3000;
const MAX_MATERIAL_CHARS = 12_000;

export type AiNoteDraftResult = { title: string; explanation: string; source_quote: string };

export interface QuizGenResult {
  refused: boolean;
  questions: Array<{ question: string; reference_answer: string; key_points: string[]; source_quote: string }>;
}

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
  const reply = await complete105b(AI_NOTE_DRAFT_SYSTEM, data, { maxTokens: 700 });
  const [note] = labelledBlocks(reply, ["TITLE", "LINE", "NOTE"]);
  const title = note?.("TITLE")[0]?.slice(0, 160);
  const explanation = note?.("NOTE")[0]?.slice(0, 2000);
  const source_quote = note && quotedLine(note, lines);
  if (!title || !explanation || !source_quote) throw new SarvamError("Incomplete note.", 502, false, "invalid_answer");
  return { title, explanation, source_quote, promptVersion: PROMPT_VERSIONS.aiNoteDraft };
}

// The model names a line number. The text always comes from the page itself.
function quotedLine(block: Block, lines: string[]): string | undefined {
  return lines[Number(/\d+/.exec(block("LINE")[0] ?? "")?.[0]) - 1];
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
  const reply = await complete105b(QUIZ_GEN_SYSTEM, numbered(lines), { maxTokens: 1200 });
  const asked = new Set<string>();
  return labelledBlocks(reply, ["QUESTION", "LINE", "ANSWER", "POINT"]).flatMap((block) => {
    const [question] = block("QUESTION");
    const [reference_answer] = block("ANSWER");
    const source_quote = quotedLine(block, lines);
    if (!question || !reference_answer || !source_quote || asked.has(question.toLowerCase())) return [];
    asked.add(question.toLowerCase());
    const key_points = block("POINT").map((point) => point.slice(0, 240)).slice(0, 3);
    return [{ question, reference_answer, key_points, source_quote }];
  }).slice(0, 3);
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
  const result = await runSarvam105bJson(CONNECT_REASON_SYSTEM, data, connectReasonSchema, 150,
    strictFormat("connection", { reason: { type: "string" } }), 12_000);
  return result.reason;
}
