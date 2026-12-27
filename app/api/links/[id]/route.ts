import { z } from "zod";
import { recordLinkFeedback } from "@/lib/links-db";
import { isUuid } from "@/lib/materials";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const feedbackSchema = z.object({
  feedback: z.enum(["useful", "not_related"]),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) return Response.json({ error: "Invalid link id." }, { status: 400 });
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonWithVisitor({ error: "Invalid JSON body." }, 400, auth.session);
  }
  const parsed = feedbackSchema.safeParse(body);
  if (!parsed.success) {
    return jsonWithVisitor({ error: "Invalid feedback value." }, 400, auth.session);
  }

  try {
    const ok = await recordLinkFeedback(auth.session.visitorId, id, parsed.data.feedback);
    if (!ok) return jsonWithVisitor({ error: "Link not found." }, 404, auth.session);
    return jsonWithVisitor({ ok: true, feedback: parsed.data.feedback }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not save link feedback.") },
      500,
      auth.session,
    );
  }
}
