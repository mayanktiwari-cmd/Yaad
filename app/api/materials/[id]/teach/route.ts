import { z } from "zod";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";
import { getMaterialForVisitor } from "@/lib/materials-db";
import { getRubric, saveRubric, saveCheck } from "@/lib/teach-db";
import { checkExplanation, followUp, generateConcepts } from "@/lib/sarvam/teach";
import { SarvamError } from "@/lib/sarvam/client";
import { studyFailure } from "@/lib/sarvam/failure";
import { reportFailure } from "@/lib/server-failure";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";

const input = z.discriminatedUnion("step", [
  z.object({ step: z.literal("start") }),
  z.object({ step: z.literal("recall"), answer: z.string().trim().min(3).max(2500) }),
  z.object({ step: z.literal("check"), answer: z.string().trim().min(3).max(2500), schedule: z.boolean(), final: z.boolean().optional() }),
]);

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const owner = auth.session.visitorId;
  const reply = (data: object, status = 200) => jsonWithVisitor(data, status, auth.session);
  const { id } = await params;
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ error: "Explain the reading in up to 2,500 characters." }, 400);
  try {
    const reading = await getMaterialForVisitor(owner, id);
    if (!reading) return reply({ error: "Reading unavailable." }, 404);
    const recall = parsed.data.step === "recall";
    const rubric = await getRubric(owner, id, recall);
    const unavailable = { error: "Challenge unavailable or already completed. Refresh Revise." };
    if (recall && !rubric) return reply(unavailable, 409);
    if (parsed.data.step === "start") {
      if (!rubric) {
        await checkAndRecordUsage(owner, "teach_prepare");
        const concepts = await generateConcepts(reading.extractedText.slice(0, 12_000));
        if (!concepts.length) return reply({ error: "No verifiable ideas found. Try a clearer reading." }, 422);
        await saveRubric(owner, id, concepts);
      }
      return reply({ partial: reading.extractedText.length > 12_000 });
    }
    if (!rubric) return reply({ error: "Open Teach it back to prepare your reading first." }, 409);
    await checkAndRecordUsage(owner, "teach_check");
    const { answer } = parsed.data;
    const items = await checkExplanation(rubric, answer);
    const saved = await saveCheck(owner, id, items, parsed.data.step === "recall" || parsed.data.schedule, recall);
    if (!saved) return reply(unavailable, 409);
    if (parsed.data.step === "recall") return reply({ completed: true });
    const focus = items.find((i) => i.result === "missed") ?? items.find((i) => i.result === "uncertain") ?? items[0];
    const question = parsed.data.final ? null : await followUp(focus.idea, focus.result === "covered", answer).catch((err: unknown) => {
      reportFailure("teach follow-up", err, "Follow-up unavailable.");
      return null;
    });
    return reply({ items, followUp: question, ...saved });
  } catch (err) {
    if (err instanceof UsageCapError) return reply({ error: err.message }, 429);
    if (err instanceof SarvamError) return reply(studyFailure("teach", err), 502);
    return reply({ error: reportFailure("teach", err, "Couldn’t check this reading.") }, 500);
  }
}
