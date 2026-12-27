import { z } from "zod";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";
import { getDbClient } from "@/lib/db";
import { DataFailure, reportFailure } from "@/lib/server-failure";
import { getMaterialForVisitor } from "@/lib/materials-db";
import { askTutor } from "@/lib/sarvam/lesson";
import { answerResponse } from "@/lib/answer-stream";
import { SarvamError } from "@/lib/sarvam/client";
import { studyFailure } from "@/lib/sarvam/failure";
import { comparison, hits } from "@/lib/workspace";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";

export async function GET(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const query = new URL(request.url).searchParams.get("q")?.trim();
  if (!query || query.length > 120) return jsonWithVisitor({ error: "Enter up to 120 characters." }, 400, auth.session);
  try {
    const { data, error } = await getDbClient().rpc("search_workspace", {
      p_owner: auth.session.visitorId, p_query: query,
    });
    if (error) throw new DataFailure("Search", error.code);
    return jsonWithVisitor({ matches: hits.parse(data) }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor({ error: reportFailure("search", err, "Search unavailable.") }, 500, auth.session);
  }
}

export async function PATCH(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const parsed = z.object({ id: z.string().uuid(), folder: z.string().trim().max(60) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonWithVisitor({ error: "Invalid subject." }, 400, auth.session);
  try {
    const { id, folder } = parsed.data;
    const { data, error } = await getDbClient().from("notes").update({ folder })
      .eq("visitor_id", auth.session.visitorId).eq("id", id).select("id").maybeSingle();
    if (error) throw new DataFailure("Move note", error.code);
    if (!data) return jsonWithVisitor({ error: "Note unavailable." }, 404, auth.session);
    return jsonWithVisitor({ folder }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor({ error: reportFailure("folder", err, "Couldn’t move note.") }, 500, auth.session);
  }
}

export async function POST(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const reply = (data: object, status = 200) => jsonWithVisitor(data, status, auth.session);
  const parsed = comparison.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: "Pick two or three different readings." }, 400);
  try {
    const owner = auth.session.visitorId;
    const readings = await Promise.all(parsed.data.map(id => getMaterialForVisitor(owner, id)));
    if (readings.some(r => !r)) return reply({ error: "Reading unavailable." }, 404);
    await checkAndRecordUsage(owner, "combined_summary");
    return answerResponse(auth.session, async (live) => {
      const { answer } = await askTutor({
        question: "Compare these numbered readings using only the supplied excerpts. Summarise each by number and title. Explain important differences and any shared takeaway. Flag missing evidence.",
        materialExcerpt: JSON.stringify(readings.map((r,i) => ({
          number: i + 1, title: r?.title, excerpt: r?.extractedText.slice(0,4500),
        }))),
      }, live);
      return { answer };
    }, (err) => err instanceof SarvamError
      ? studyFailure("tutor", err)
      : { error: reportFailure("compare", err, "Couldn’t compare readings.") });
  } catch (err) {
    if (err instanceof UsageCapError) return reply({ error: err.message }, 429);
    return reply({ error: reportFailure("compare", err, "Couldn’t compare readings.") }, 500);
  }
}
