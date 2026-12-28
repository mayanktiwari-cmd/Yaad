import type {
  AiNoteDraftResult,
  PaperSummaryResult,
  QuizGenResult,
} from "../chat";

export function mockSideChat(params: {
  question: string;
  pastSnippets: Array<{ title: string; excerpt: string }>;
}) {
  const lower = params.question.toLowerCase();
  if (lower.includes("stock") || lower.includes("price") || lower.includes("weather")) {
    return {
      answer: "The provided material does not say anything about that.",
      cited_source: null,
      supported: false,
    };
  }
  const past = params.pastSnippets[0];
  return {
    answer: past
      ? `Based on this passage, retrieving an idea from memory strengthens recall. This also connects with your earlier reading (${past.title}).`
      : "Based on this passage, pulling an idea out of memory strengthens recall more than passive rereading.",
    cited_source: past ? past.title : null,
    supported: true,
  };
}

export function mockNoteDraft(passage: string): AiNoteDraftResult {
  const quote =
    passage
      .split(/(?<=[.!?।])\s+/)
      .map((s) => s.trim())
      .find((s) => s.length >= 10) ?? passage.slice(0, 120);
  return {
    title: "Key concept from passage",
    explanation:
      "Testing yourself forces memory retrieval, which strengthens recall over passive rereading.",
    source_quote: quote,
  };
}

export function mockQuiz(text: string): QuizGenResult {
  const sentences = text
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);
  const s1 = sentences[0] ?? text.slice(0, 100);
  const s2 = sentences[1] ?? s1;
  const s3 = sentences[2] ?? s1;
  return {
    refused: false,
    questions: [
      {
        question: "What is the main idea stated at the start of this passage?",
        reference_answer: s1,
        key_points: [s1],
        source_quote: s1,
      },
      {
        question: "Why does this approach work according to the text?",
        reference_answer: s2,
        key_points: [s2],
        source_quote: s2,
      },
      {
        question: "What practical rule or detail does the passage highlight?",
        reference_answer: s3,
        key_points: [s3],
        source_quote: s3,
      },
    ],
  };
}

export function mockPaperSummary(): PaperSummaryResult {
  return {
    problem: "Passive reading creates an illusion of mastery while forgetting happens rapidly.",
    method: "Combine active recall prompts with spaced intervals (2, 3, 7, 14, 30 days).",
    results: "Retrieving ideas from memory strengthens long-term retention compared with rereading.",
    limitations: "Summary covers only the supplied excerpt; rule-based intervals are fixed.",
  };
}
