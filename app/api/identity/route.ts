import { getDbClient } from "@/lib/db";
import { profileFields } from "@/lib/identity";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";
import { DataFailure, reportFailure } from "@/lib/server-failure";

export async function GET(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  try {
    const { data, error } = await getDbClient().from("study_profiles")
      .select("name, profession, answer_language").eq("visitor_id", session.visitorId).maybeSingle();
    if (error) throw new DataFailure("Read profile", error.code);
    const identity = profileFields.nullable().parse(data);
    return jsonWithVisitor({ identity, signedIn: !!session.signedIn }, 200, session);
  } catch (err) {
    return jsonWithVisitor({ error: reportFailure("profile", err, "Couldn’t load your profile.") }, 500, session);
  }
}

export async function PUT(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const fields = profileFields.safeParse(await request.json().catch(() => null));
  if (!fields.success) return jsonWithVisitor({ error: "Check your name, profession and answer language." }, 400, session);
  try {
    const { error } = await getDbClient().from("study_profiles")
      .upsert({ visitor_id: session.visitorId, ...fields.data }, { onConflict: "visitor_id" });
    if (error) throw new DataFailure("Update profile", error.code);
    return jsonWithVisitor({ identity: fields.data }, 200, session);
  } catch (err) {
    return jsonWithVisitor({ error: reportFailure("profile", err, "Couldn’t save your profile.") }, 500, session);
  }
}
