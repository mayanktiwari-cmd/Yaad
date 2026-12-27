import { z } from "zod";
import { isUuid } from "@/lib/materials";
import { selfGradeAttempt } from "@/lib/quiz-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const selfGradeSchema = z.object({ score: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]) });

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) return Response.json({ error: "Invalid attempt id." }, { status: 400 });
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonWithVisitor({ error: "Invalid JSON body." }, 400, auth.session);
  }
  const parsed = selfGradeSchema.safeParse(body);
  if (!parsed.success) {
    return jsonWithVisitor({ error: "Score must be 0, 1, 2, or 3." }, 400, auth.session);
  }

  try {
    const ok = await selfGradeAttempt(auth.session.visitorId, id, parsed.data.score);
    if (!ok) {
      return jsonWithVisitor({ error: "Attempt not found." }, 404, auth.session);
    }
    return jsonWithVisitor({ ok: true, score: parsed.data.score }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not save self-grade.") },
      500,
      auth.session,
    );
  }
}
