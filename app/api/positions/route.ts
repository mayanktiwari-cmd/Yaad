import { checkpoint } from "@/lib/positions";
import { recentReadings } from "@/lib/positions-db";
import { getDbClient } from "@/lib/db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";
import { DataFailure, reportFailure } from "@/lib/server-failure";

export async function GET(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  try {
    const readings = await recentReadings(session.visitorId);
    return jsonWithVisitor({ readings, signedIn: !!session.signedIn }, 200, session);
  } catch (err) {
    return jsonWithVisitor({ error: reportFailure("recent", err, "Reading history unavailable.") }, 500, session);
  }
}

export async function POST(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const input = checkpoint.safeParse(await request.json().catch(() => null));
  if (!input.success) return jsonWithVisitor({ error: "Invalid reading position." }, 400, session);
  const { id, ...point } = input.data;
  try {
    const { data, error } = await getDbClient().rpc("save_reading_position", {
      p_owner: session.visitorId, p_id: id, p_position: point,
    });
    if (error) throw new DataFailure("Save position", error.code);
    return jsonWithVisitor({ saved: data === true }, data === true ? 200 : 404, session);
  } catch (err) {
    return jsonWithVisitor({ error: reportFailure("position", err, "Position not saved.") }, 500, session);
  }
}
