import { studyFailure } from "@/lib/sarvam/failure";
import { z } from "zod";
import { isUuid } from "@/lib/materials";
import { getQuestionForVisitor, insertAttempt } from "@/lib/quiz-db";
import { SarvamError } from "@/lib/sarvam/client";
import { gradeRecallAnswer } from "@/lib/sarvam/grade";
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

    const answer = parsed.data.answer.trim();
    // An empty answer scores 0 without a model call, so it costs nothing.
    if (answer) await checkAndRecordUsage(auth.session.visitorId, "prism_grade");
    const { sourceQuote, referenceAnswer, keyPoints } = question;
    const grade = await gradeRecallAnswer({ sourceQuote, referenceAnswer, keyPoints, userAnswer: answer });
    const attempt = await insertAttempt({
      visitorId: auth.session.visitorId,
      questionId: question.id,
      materialId: id,
      userAnswer: answer,
      prismScore: grade.score,
      prismConfidence: grade.topProbability,
      isNotSure: grade.isNotSure,
      finalScore: grade.score,
      missedIdea: grade.points.filter(({ result }) => result === "missed").map(({ text }) => text).join(" "),
    });
    return jsonWithVisitor({ attemptId: attempt.id, ...grade, referenceAnswer, sourceQuote }, 201, auth.session);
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
