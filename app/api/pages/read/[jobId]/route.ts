import { verifyJob } from "@/lib/reading-job";
import { SarvamError } from "@/lib/sarvam/client";
import { getParseJobOutcome } from "@/lib/sarvam/doc-ai";
import { studyFailure } from "@/lib/sarvam/failure";
import { reportFailure } from "@/lib/server-failure";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export async function GET(request: Request, context: { params: Promise<{ jobId: string }> }) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  try {
    const id = verifyJob(session.visitorId, (await context.params).jobId);
    if (!id) return jsonWithVisitor({ error: "Reading job unavailable or expired." }, 404, session);
    return jsonWithVisitor(await getParseJobOutcome(id), 200, session);
  } catch (err) {
    if (err instanceof SarvamError) return jsonWithVisitor(studyFailure("read status", err), 502, session);
    return jsonWithVisitor({ error: reportFailure("read status", err, "Couldn’t check reading progress.") }, 500, session);
  }
}
