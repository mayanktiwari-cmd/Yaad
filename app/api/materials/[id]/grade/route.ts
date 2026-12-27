import { studyFailure } from "@/lib/sarvam/failure";
import { z } from "zod";
import { isUuid } from "@/lib/materials";
import { getQuestionForVisitor, insertAttempt } from "@/lib/quiz-db";
import { SarvamError } from "@/lib/sarvam/client";
import { gradeRecallAnswer } from "@/lib/sarvam/prism";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const gradeInputSchema = z.object({
  questionId: z.string().uuid(),
  answer: z.string().max(1500),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) return Response.json({ error: "Invalid material id." }, { status: 400 });
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonWithVisitor({ error: "Invalid JSON body." }, 400, auth.session);
  }
  const parsed = gradeInputSchema.safeParse(body);
  if (!parsed.success) {
    return jsonWithVisitor({ error: "Invalid answer submission." }, 400, auth.session);
  }

  try {
    const question = await getQuestionForVisitor(
      auth.session.visitorId,
      parsed.data.questionId,
    );
    if (!question || question.materialId !== id) {
      return jsonWithVisitor({ error: "Question not found." }, 404, auth.session);
    }

    const trimmed = parsed.data.answer.trim();
    if (trimmed.length === 0) {
      const attempt = await insertAttempt({
        visitorId: auth.session.visitorId,
        questionId: question.id,
        materialId: id,
        userAnswer: "",
        prismScore: 0,
        prismConfidence: 1,
        isNotSure: false,
        finalScore: 0,
        missedIdea: question.referenceAnswer,
      });
      return jsonWithVisitor(
        {
          attemptId: attempt.id,
          score: 0,
          isNotSure: false,
          topProbability: 1,
          referenceAnswer: question.referenceAnswer,
          sourceQuote: question.sourceQuote,
          missedIdea: question.referenceAnswer,
        },
        201,
        auth.session,
      );
    }

    await checkAndRecordUsage(auth.session.visitorId, "prism_grade");
    const grade = await gradeRecallAnswer({
      sourceQuote: question.sourceQuote,
      referenceAnswer: question.referenceAnswer,
      userAnswer: trimmed,
    });

    const missedIdea = grade.score < 3 ? question.referenceAnswer : "";
    const attempt = await insertAttempt({
      visitorId: auth.session.visitorId,
      questionId: question.id,
      materialId: id,
      userAnswer: trimmed,
      prismScore: grade.score,
      prismConfidence: grade.topProbability,
      isNotSure: grade.isNotSure,
      finalScore: grade.score,
      missedIdea,
    });

    return jsonWithVisitor(
      {
        attemptId: attempt.id,
        score: grade.score,
        isNotSure: grade.isNotSure,
        topProbability: grade.topProbability,
        referenceAnswer: question.referenceAnswer,
        sourceQuote: question.sourceQuote,
        missedIdea,
      },
      201,
      auth.session,
    );
  } catch (err) {
    if (err instanceof UsageCapError) {
      return jsonWithVisitor({ error: err.message }, 429, auth.session);
    }
    if (err instanceof SarvamError) {
      return jsonWithVisitor(studyFailure("grade", err), err.status === 429 ? 429 : 502, auth.session);
    }
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not grade answer.") },
      500,
      auth.session,
    );
  }
}
