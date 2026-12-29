import { SarvamError } from "@/lib/sarvam/client";
import { liveFailure, providerFailure } from "@/lib/live-errors";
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
  if (!agent) return reply(liveFailure("settings"), 503);
  try {
    await checkAndRecordUsage(auth.session.visitorId, "live_call");
    return reply(await openCall(agent));
  } catch (err) {
    if (err instanceof UsageCapError) return reply(liveFailure("limit"), 429);
    if (err instanceof SarvamError) {
      const failure = providerFailure(err.status);
      reportFailure("live tutor access", err, failure.error);
      // Keep upstream authentication separate from the student's own session.
      return reply(failure, err.status === 429 ? 429 : 502);
    }
    const failure = liveFailure("unavailable");
    reportFailure("live tutor", err, failure.error);
    return reply(failure, 500);
  }
}
