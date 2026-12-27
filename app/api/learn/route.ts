import { getDbClient } from "@/lib/db";
import { getMaterialForVisitor } from "@/lib/materials-db";
import { teachTopic } from "@/lib/sarvam/lesson";
import { topicInput } from "@/lib/search";
import { searchWeb } from "@/lib/tavily";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";
import { DataFailure, reportFailure } from "@/lib/server-failure";

export async function POST(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const { session } = auth;
  const fail = (error: string, status: number) => jsonWithVisitor({ error }, status, session);
  const key = process.env.TAVILY_API_KEY?.trim();
  if (!key) return fail("Web search is not configured on this deployment.", 424);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return fail("Invalid request.", 415);
  const input = topicInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return fail("Use 3 to 300 characters for your topic.", 400);
  const { topic, materialId } = input.data;
  try {
    const reading = materialId ? await getMaterialForVisitor(session.visitorId, materialId) : null;
    if (materialId && !reading) return fail("Reading unavailable.", 404);
    await checkAndRecordUsage(session.visitorId, "learn");
    const { data, error } = await getDbClient().rpc("reserve_search", {});
    if (error) throw new DataFailure("Search budget", error.code);
    if (data !== true) return fail("This month’s search limit has been reached.", 429);
    const sources = await searchWeb(topic, key);
    if (!sources.length) return fail("No suitable sources found. Try a more specific question.", 422);
    const steps = await teachTopic(topic, sources, reading?.extractedText).catch((err) => {
      reportFailure("web lesson", err, "Lesson unavailable.");
      return [];
    });
    return jsonWithVisitor({ steps, sources }, 200, session);
  } catch (err) {
    if (err instanceof UsageCapError) return fail(err.message, 429);
    return fail(reportFailure("search", err, "Search unavailable. Please try again."), 502);
  }
}
