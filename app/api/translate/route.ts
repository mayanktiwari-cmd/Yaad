import { translate, translationInput } from "@/lib/sarvam/translate";
import { studyFailure } from "@/lib/sarvam/failure";
import { SarvamError } from "@/lib/sarvam/client";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";
import { reportFailure } from "@/lib/server-failure";

export async function POST(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const fail = (error: string, status: number) => jsonWithVisitor({ error }, status, session);
  if (Number(request.headers.get("content-length")) > 8192) return fail("Select a shorter passage.", 413);
  const input = translationInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("Choose a language and up to 1,000 characters.", 400);
  try {
    await checkAndRecordUsage(session.visitorId, "translate");
    return jsonWithVisitor({ text: await translate(input.data) }, 200, session);
  } catch (err) {
    if (err instanceof UsageCapError) return fail(err.message, 429);
    if (err instanceof SarvamError) return jsonWithVisitor(studyFailure("translate", err), 502, session);
    return fail(reportFailure("translate", err, "Translation unavailable."), 500);
  }
}
