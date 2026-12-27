import { z } from "zod";
import { isUuid } from "@/lib/materials";
import { recordReviewOutcome } from "@/lib/reviews-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reviewOutcomeSchema = z.object({
  result: z.enum(["strong", "partly", "wrong"]),
});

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
  const parsed = reviewOutcomeSchema.safeParse(body);
  if (!parsed.success) {
    return jsonWithVisitor({ error: "Result must be strong, partly, or wrong." }, 400, auth.session);
  }

  try {
    const next = await recordReviewOutcome(auth.session.visitorId, id, parsed.data.result);
    if (!next) return jsonWithVisitor({ error: "Review not found." }, 404, auth.session);
    return jsonWithVisitor(next, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not update review.") },
      500,
      auth.session,
    );
  }
}
