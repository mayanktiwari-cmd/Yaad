import { isUuid } from "@/lib/materials";
import { getMaterialForVisitor } from "@/lib/materials-db";
import { voiceAgent } from "@/lib/sarvam/voice-agent";
import { reportFailure } from "@/lib/server-failure";
import { getRubric } from "@/lib/teach-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

// What the live tutor needs to know about one reading before a call starts.
export async function GET(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const reply = (data: object, status = 200) => jsonWithVisitor(data, status, auth.session);
  const agent = voiceAgent();
  if (!agent) return reply({ agent: null });
  const id = new URL(request.url).searchParams.get("material") ?? "";
  if (!isUuid(id)) return reply({ error: "Choose a reading." }, 400);
  try {
    const owner = auth.session.visitorId;
    const [reading, rubric] = await Promise.all([getMaterialForVisitor(owner, id), getRubric(owner, id)]);
    if (!reading || !rubric) return reply({ error: "Start Teach it back for this reading first." }, 404);
    return reply({ agent, variables: {
      reading_title: reading.title,
      reading_text: reading.extractedText.slice(0, 6000),
      key_ideas: rubric.map(({ title }, i) => `${i + 1}. ${title}`).join("\n"),
    } });
  } catch (err) {
    return reply({ error: reportFailure("live tutor", err, "Live tutor unavailable.") }, 500);
  }
}
