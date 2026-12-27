import { skipDemoReviewsAhead } from "@/lib/demo-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  try {
    const updatedCount = await skipDemoReviewsAhead(auth.session.visitorId, 3);
    return jsonWithVisitor({ updatedCount }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not skip demo reviews ahead.") },
      500,
      auth.session,
    );
  }
}
