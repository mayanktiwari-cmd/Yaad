import { getMaterialForVisitor } from "@/lib/materials-db";
import { askTutor } from "@/lib/sarvam/lesson";
import { SarvamError } from "@/lib/sarvam/client";
import { studyFailure } from "@/lib/sarvam/failure";
import { topicInput } from "@/lib/search";
import { lookupWeb } from "@/lib/tavily";
import { tutorContext } from "@/lib/teach-db";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";
import { reportFailure } from "@/lib/server-failure";

export async function POST(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const fail = (error: string, status: number) => jsonWithVisitor({ error }, status, session);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("Invalid request.", 415);
  const input = topicInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("Use 3 to 300 characters for your topic.", 400);
  const { topic, materialId } = input.data;
  try {
    const reading = materialId ? await getMaterialForVisitor(session.visitorId, materialId) : null;
    if (materialId && !reading) return fail("Reading unavailable.", 404);
    await checkAndRecordUsage(session.visitorId, "learn");
    const { answer, web, locale } = await askTutor({
      learner: await tutorContext(session.visitorId,materialId).catch(err => {
        reportFailure("preferences",err,"Personalisation unavailable.");
        return undefined;
      }),
      language: input.data.language,
      spoken: input.data.spoken,
      question: topic, web: lookupWeb(topic), materialExcerpt: reading?.extractedText.slice(0, 2000),
    });
    return jsonWithVisitor({ answer, web, locale }, 200, session);
  } catch (err) {
    if (err instanceof UsageCapError) return fail(err.message, 429);
    if (err instanceof SarvamError) {
      return jsonWithVisitor(studyFailure("tutor", err), err.status === 429 ? 429 : 502, session);
    }
    return fail(reportFailure("lesson", err, "Couldn’t answer. Please try again."), 502);
  }
}
