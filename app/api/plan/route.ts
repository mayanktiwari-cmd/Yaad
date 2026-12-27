import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";
import { getDbClient } from "@/lib/db";
import { planSchema } from "@/lib/plan";
import { DataFailure, reportFailure } from "@/lib/server-failure";

export async function GET(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  try {
    const { data, error } = await getDbClient().rpc("study_plan", { p_owner: auth.session.visitorId });
    if (error) throw new DataFailure("Plan", error.code);
    return jsonWithVisitor(planSchema.parse(data), 200, auth.session);
  } catch (err) {
    return jsonWithVisitor({ error: reportFailure("plan", err, "Plan unavailable.") }, 500, auth.session);
  }
}
