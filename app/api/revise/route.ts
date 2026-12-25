import { listReviewsForVisitor } from "@/lib/notes-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  try {
    const reviews = await listReviewsForVisitor(auth.session.visitorId);
    return jsonWithVisitor(
      { ...reviews, dueCount: reviews.due.length },
      200,
      auth.session,
    );
  } catch (err) {
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not load due reviews.") },
      500,
      auth.session,
    );
  }
}
