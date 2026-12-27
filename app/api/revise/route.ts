import { memoryQueue } from "@/lib/teach-db";
import { reportFailure } from "@/lib/server-failure";
import { countDueReviews, listReviewsForVisitor } from "@/lib/reviews-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  try {
    const view = new URL(request.url).searchParams.get("view");
    if (view === "memory") return jsonWithVisitor(await memoryQueue(auth.session.visitorId, true), 200, auth.session);
    if (view === "count") {
      // A background badge must not overwrite a new session from a concurrent page request.
      if (auth.session.setCookieHeader) return Response.json({ dueCount: 0 });
      const owner = auth.session.visitorId;
      const [notes, memory] = await Promise.all([countDueReviews(owner), memoryQueue(owner)]);
      return jsonWithVisitor({ dueCount: notes + memory.ready }, 200, auth.session);
    }
    const reviews = await listReviewsForVisitor(auth.session.visitorId);
    return jsonWithVisitor(
      { ...reviews, dueCount: reviews.due.length },
      200,
      auth.session,
    );
  } catch (err) {
    return jsonWithVisitor(
      { error: reportFailure("GET revise", err, "Could not load due reviews.") },
      500,
      auth.session,
    );
  }
}
