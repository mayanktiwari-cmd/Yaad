import { z } from "zod";
import { getDbClient } from "./db";
import { quoteExistsInText } from "./quote-check";

const questionRowSchema = z.object({
  id: z.string().uuid(),
  prompt_text: z.string(),
  reference_answer: z.string(),
  source_quote: z.string(),
  prompt_version: z.string(),
  created_at: z.string(),
});

export interface QuestionItem {
  id: string;
  promptText: string;
  referenceAnswer: string;
  sourceQuote: string;
  promptVersion: string;
}

export async function listQuestionsForMaterial(
  visitorId: string,
  materialId: string,
): Promise<QuestionItem[]> {
  const db = getDbClient();
  const { data, error } = await db
    .from("questions")
    .select("id, prompt_text, reference_answer, source_quote, prompt_version, created_at")
    .eq("visitor_id", visitorId)
    .eq("material_id", materialId)
    .order("created_at", { ascending: true })
    .limit(10);
  if (error) throw new Error(`Could not load quiz questions: ${error.message}`);
  return z
    .array(questionRowSchema)
    .parse(data ?? [])
    .map((r) => ({
      id: r.id,
      promptText: r.prompt_text,
      referenceAnswer: r.reference_answer,
      sourceQuote: r.source_quote,
      promptVersion: r.prompt_version,
    }));
}

export async function saveGroundedQuestions(input: {
  visitorId: string;
  materialId: string;
  materialText: string;
  promptVersion: string;
  candidates: Array<{
    question: string;
    reference_answer: string;
    source_quote: string;
  }>;
}): Promise<{ saved: QuestionItem[]; droppedCount: number }> {
  const verified = input.candidates.filter((q) =>
    quoteExistsInText(q.source_quote, input.materialText),
  );
  const droppedCount = input.candidates.length - verified.length;
  if (verified.length === 0) {
    return { saved: [], droppedCount };
  }

  const db = getDbClient();
  const { data, error } = await db
    .from("questions")
    .insert(
      verified.slice(0, 3).map((q) => ({
        visitor_id: input.visitorId,
        material_id: input.materialId,
        prompt_text: q.question,
        reference_answer: q.reference_answer,
        source_quote: q.source_quote,
        prompt_version: input.promptVersion,
      })),
    )
    .select("id, prompt_text, reference_answer, source_quote, prompt_version, created_at");

  if (error) throw new Error(`Could not save questions: ${error.message}`);
  return {
    saved: z
      .array(questionRowSchema)
      .parse(data ?? [])
      .map((r) => ({
        id: r.id,
        promptText: r.prompt_text,
        referenceAnswer: r.reference_answer,
        sourceQuote: r.source_quote,
        promptVersion: r.prompt_version,
      })),
    droppedCount,
  };
}

export async function getQuestionForVisitor(
  visitorId: string,
  questionId: string,
): Promise<(QuestionItem & { materialId: string }) | null> {
  const db = getDbClient();
  const { data, error } = await db
    .from("questions")
    .select("id, material_id, prompt_text, reference_answer, source_quote, prompt_version, created_at")
    .eq("visitor_id", visitorId)
    .eq("id", questionId)
    .maybeSingle();
  if (error) throw new Error(`Could not load question: ${error.message}`);
  if (!data) return null;
  const r = data as {
    id: string;
    material_id: string;
    prompt_text: string;
    reference_answer: string;
    source_quote: string;
    prompt_version: string;
  };
  return {
    id: r.id,
    materialId: r.material_id,
    promptText: r.prompt_text,
    referenceAnswer: r.reference_answer,
    sourceQuote: r.source_quote,
    promptVersion: r.prompt_version,
  };
}

export async function insertAttempt(input: {
  visitorId: string;
  questionId: string;
  materialId: string;
  userAnswer: string;
  prismScore: number | null;
  prismConfidence: number | null;
  isNotSure: boolean;
  finalScore: number;
  missedIdea: string;
}): Promise<{ id: string }> {
  const db = getDbClient();
  const { data, error } = await db
    .from("attempts")
    .insert({
      visitor_id: input.visitorId,
      question_id: input.questionId,
      material_id: input.materialId,
      user_answer: input.userAnswer,
      prism_score: input.prismScore,
      prism_confidence: input.prismConfidence,
      is_not_sure: input.isNotSure,
      final_score: input.finalScore,
      missed_idea: input.missedIdea,
    })
    .select("id")
    .single();
  if (error) throw new Error(`Could not save quiz attempt: ${error.message}`);
  return { id: (data as { id: string }).id };
}

export async function selfGradeAttempt(
  visitorId: string,
  attemptId: string,
  finalScore: 0 | 1 | 2 | 3,
): Promise<boolean> {
  const db = getDbClient();
  const { data, error } = await db
    .from("attempts")
    .update({ final_score: finalScore, self_graded: true })
    .eq("visitor_id", visitorId)
    .eq("id", attemptId)
    .select("id")
    .maybeSingle();
  if (error) throw new Error(`Could not save self-grade: ${error.message}`);
  return Boolean(data);
}
