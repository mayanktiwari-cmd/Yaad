import { z } from "zod";
import { isUuid } from "@/lib/materials";
import { suggestedResult } from "@/lib/recall";
import { getReviewNote, recordReviewOutcome } from "@/lib/reviews-db";
import { SarvamError } from "@/lib/sarvam/client";
import { studyFailure } from "@/lib/sarvam/failure";
import { gradeRecallAnswer } from "@/lib/sarvam/grade";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// First the student recalls, then they confirm how well it went.
const reviewSchema = z.union([
  z.object({ answer: z.string().trim().min(3).max(1500) }),
  z.object({ result: z.enum(["strong", "partly", "wrong"]) }),
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) return Response.json({ error: "Invalid review id." }, { status: 400 });
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonWithVisitor({ error: "Invalid JSON body." }, 400, auth.session);
  }
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return jsonWithVisitor({ error: "Write what you remember in 3 to 1,500 characters." }, 400, auth.session);
  }

  try {
    const owner = auth.session.visitorId;
    if ("answer" in parsed.data) {
      const note = await getReviewNote(owner, id);
      if (!note) return jsonWithVisitor({ error: "Review not found." }, 404, auth.session);
      await checkAndRecordUsage(owner, "review_check");
      const grade = await gradeRecallAnswer({
        sourceQuote: note.sourceQuote, referenceAnswer: note.body, userAnswer: parsed.data.answer,
      });
      return jsonWithVisitor({ score: grade.score, suggested: suggestedResult(grade) }, 200, auth.session);
    }
    const next = await recordReviewOutcome(owner, id, parsed.data.result);
    if (!next) return jsonWithVisitor({ error: "Review not found." }, 404, auth.session);
    return jsonWithVisitor(next, 200, auth.session);
  } catch (err) {
    if (err instanceof UsageCapError) return jsonWithVisitor({ error: err.message }, 429, auth.session);
    if (err instanceof SarvamError) return jsonWithVisitor(studyFailure("grade", err), 502, auth.session);
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not update review.") },
      500,
      auth.session,
    );
  }
}
