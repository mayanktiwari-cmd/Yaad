import { bookScope } from "@/lib/visitor";
import { reportFailure } from "@/lib/server-failure";
import { deleteAllVisitorData, getProfileStatsForVisitor } from "@/lib/profile-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  try {
    const stats = await getProfileStatsForVisitor(auth.session.visitorId);
    return jsonWithVisitor({ stats }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not load profile stats.") },
      500,
      auth.session,
    );
  }
}

export async function DELETE(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  try {
    await deleteAllVisitorData(auth.session.visitorId);
    return jsonWithVisitor({ deleted: true, bookScope: bookScope(auth.session.visitorId) }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: reportFailure("delete visitor data", err, "Could not delete all data. Please retry.") },
      500,
      auth.session,
    );
  }
}
