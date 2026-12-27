import { studyFailure } from "@/lib/sarvam/failure";
import { reportFailure } from "@/lib/server-failure";
import { z } from "zod";
import {
  findRelevantPastSnippets,
  insertChatTurn,
  listMessagesForMaterial,
} from "@/lib/chat-db";
import { isUuid } from "@/lib/materials";
import { getMaterialForVisitor } from "@/lib/materials-db";
import { askTutor } from "@/lib/sarvam/lesson";
import { lookupWeb } from "@/lib/tavily";
import { replyLanguage } from "@/lib/reply-language";
import { tutorContext } from "@/lib/teach-db";
import { SarvamError } from "@/lib/sarvam/client";
import { checkIfUserIsStuck } from "@/lib/sarvam/prism";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const chatInputSchema = z.object({
  passage: z.string().trim().max(3000).default(""),
  question: z.string().trim().min(1).max(600),
  web: z.boolean().default(false),
  language: replyLanguage.optional(),
  spoken: replyLanguage.optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) return Response.json({ error: "Invalid material id." }, { status: 400 });
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  try {
    const messages = await listMessagesForMaterial(auth.session.visitorId, id);
    return jsonWithVisitor({ messages }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: reportFailure("GET materials/[id]/chat", err, "Could not load chat.") },
      500,
      auth.session,
    );
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) return Response.json({ error: "Invalid material id." }, { status: 400 });
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonWithVisitor({ error: "Invalid JSON body." }, 400, auth.session);
  }
  const parsed = chatInputSchema.safeParse(body);
  if (!parsed.success) {
    return jsonWithVisitor(
      { error: "Ask a question up to 600 characters and keep any selection within 3,000 characters." },
      400,
      auth.session,
    );
  }

  try {
    const material = await getMaterialForVisitor(auth.session.visitorId, id);
    if (!material) {
      return jsonWithVisitor({ error: "Material not found." }, 404, auth.session);
    }

    await checkAndRecordUsage(auth.session.visitorId, "side_chat");
    const history = await listMessagesForMaterial(auth.session.visitorId, id);
    const pastSnippets = await findRelevantPastSnippets(
      auth.session.visitorId,
      id,
      `${parsed.data.passage} ${parsed.data.question}`,
    ).catch((err: unknown) => {
      reportFailure("chat related reading", err, "Earlier readings unavailable.");
      return [];
    });

    const check =
      history.length >= 1
        ? checkIfUserIsStuck({
            passage: parsed.data.passage || material.extractedText.slice(0, 1500),
            messages: [
              ...history.slice(-3).map((m) => ({ role: m.role, content: m.content })),
              { role: "user", content: parsed.data.question },
            ],
          }).catch((err: unknown) => {
            reportFailure("chat stuck check", err, "Optional suggestion unavailable.");
            return { isStuck: false, probability: 0 };
          })
        : { isStuck: false, probability: 0 };

    const [reply, stuckCheck] = await Promise.all([askTutor({
      learner: await tutorContext(auth.session.visitorId,id).catch(err => {
        reportFailure("preferences",err,"Personalisation unavailable.");
        return undefined;
      }),
      web: parsed.data.web ? lookupWeb(parsed.data.question) : undefined,
      language: parsed.data.language,
      spoken: parsed.data.spoken,
      passage: parsed.data.passage,
      materialExcerpt: material.extractedText,
      question: parsed.data.question,
      history: history.map((m) => ({ role: m.role, content: m.content })),
      pastSnippets,
    }), check]);

    const messages = await insertChatTurn({
      visitorId: auth.session.visitorId,
      materialId: id,
      question: parsed.data.question,
      answer: reply.answer,
      passage: parsed.data.passage,
      citedSource: reply.cited_source,
      web: reply.web,
      locale: reply.locale,
      promptVersion: reply.promptVersion,
    });

    return jsonWithVisitor(
      {
        messages,
        isStuck: stuckCheck.isStuck,
        stuckProbability: stuckCheck.probability,
      },
      201,
      auth.session,
    );
  } catch (err) {
    if (err instanceof UsageCapError) {
      return jsonWithVisitor({ error: err.message }, 429, auth.session);
    }
    if (err instanceof SarvamError) {
      return jsonWithVisitor(studyFailure("chat", err), err.status === 429 ? 429 : 502, auth.session);
    }
    return jsonWithVisitor(
      { error: reportFailure("POST materials/[id]/chat", err, "Couldn’t complete this conversation."), code: "history" },
      500,
      auth.session,
    );
  }
}
