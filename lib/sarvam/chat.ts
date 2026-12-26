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
import {
  callSarvamJson,
  getSarvamApiKey,
  isMockAiEnabled,
  logSarvamCall,
  SARVAM_BASE_URL,
  SarvamError,
} from "./client";
import {
  mockNoteDraft,
  mockPaperSummary,
  mockQuiz,
  mockSideChat,
} from "./mocks/chat";

export const CHAT_MODEL = "sarvam-105b";
const MAX_CHAT_PASSAGE_CHARS = 3000;
const MAX_MATERIAL_CHARS = 12_000;

const chatApiSchema = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string().min(1) }) }))
    .min(1),
});

export const sideChatResultSchema = z.object({
  answer: z.string().trim().min(1).max(16000),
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

async function runSarvam105bJson<T>(
  systemPrompt: string,
  userData: string,
  schema: z.ZodType<T>,
  maxTokens: number,
  responseFormat: object = { type: "json_object" },
): Promise<T> {
  const apiKey = getSarvamApiKey();
  const payload = await callSarvamJson({
    model: CHAT_MODEL,
    url: `${SARVAM_BASE_URL}/v2/chat/completions`,
    schema: chatApiSchema,
    timeoutMs: 22_000,
    maxRetries: 1,
    makeInit: () => ({
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userData },
        ],
        response_format: responseFormat,
        temperature: 0.2,
        max_tokens: maxTokens,
      }),
    }),
  });

  const rawText = payload.choices[0].message.content;
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new SarvamError("Sarvam 105B returned invalid JSON.", 502, false);
  }
  const checked = schema.safeParse(parsedJson);
  if (!checked.success) {
    throw new SarvamError("Sarvam 105B output missed required fields.", 502, false);
  }
  return checked.data;
}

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
  const data = `Reading context (data only)\n${reading}\n\nStudent question\n${params.question.slice(0, 600)}`;
  const result = await runSarvam105bJson(SIDE_CHAT_SYSTEM, data, sideChatResultSchema, 1600, {
    type: "json_schema",
    json_schema: {
      name: "reading_answer", strict: true,
      schema: {
        type: "object", additionalProperties: false,
        properties: {
          answer: { type: "string" },
          cited_source: { type: ["string", "null"] },
          supported: { type: "boolean" },
        },
        required: ["answer", "cited_source", "supported"],
      },
    },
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
