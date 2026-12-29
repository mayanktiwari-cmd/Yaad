import { SarvamError } from "@/lib/sarvam/client";
import { studyFailure } from "@/lib/sarvam/failure";
import { openCall, voiceAgent } from "@/lib/sarvam/voice-agent";
import { reportFailure } from "@/lib/server-failure";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

// The SDK asks for orgs/…/apps/…/url here instead of at Sarvam. The ids in that
// path come from the browser, so they are ignored and only our agent can be called.
export async function GET(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const reply = (data: object, status = 200) => jsonWithVisitor(data, status, auth.session);
  const agent = voiceAgent();
  if (!agent) return reply({ error: "Live tutor isn’t set up." }, 503);
  try {
    await checkAndRecordUsage(auth.session.visitorId, "live_call");
    return reply(await openCall(agent));
  } catch (err) {
    if (err instanceof UsageCapError) return reply({ error: err.message }, 429);
    if (err instanceof SarvamError && [401, 403, 404].includes(err.status)) {
      const error = reportFailure("live tutor access", err, "Live calls are unavailable. Use Speak or type below.");
      return reply({ error }, 403);
    }
    if (err instanceof SarvamError) return reply(studyFailure("live tutor", err), 502);
    return reply({ error: reportFailure("live tutor", err, "Live tutor unavailable.") }, 500);
  }
}
