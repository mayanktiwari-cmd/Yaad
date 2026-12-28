import { answerResponse } from "@/lib/answer-stream";
import { studyFailure } from "@/lib/sarvam/failure";
import { reportFailure } from "@/lib/server-failure";
import { z } from "zod";
import {
  deleteMessages,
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

// Remove one question and answer after the student pressed Stop.
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) return Response.json({ error: "Invalid material id." }, { status: 400 });
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const parsed = z.object({ ids: z.array(z.uuid()).length(2) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonWithVisitor({ error: "Choose one question and its answer." }, 400, auth.session);
  try {
    await deleteMessages(auth.session.visitorId, id, parsed.data.ids);
    return jsonWithVisitor({ ok: true }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor({ error: reportFailure("DELETE materials/[id]/chat", err, "Couldn’t remove that answer.") }, 500, auth.session);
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

  const owner = auth.session.visitorId;
  const { question, passage, web, language, spoken } = parsed.data;
  try {
    const [material, history, pastSnippets, learner] = await Promise.all([
      getMaterialForVisitor(owner, id),
      listMessagesForMaterial(owner, id, 6),
      findRelevantPastSnippets(owner, id, `${question} ${passage}`).catch(err => {
        reportFailure("chat related reading", err, "Earlier readings unavailable.");
        return [];
      }),
      tutorContext(owner, id).catch(err => {
        reportFailure("preferences", err, "Personalisation unavailable.");
        return undefined;
      }),
    ]);
    if (!material) return jsonWithVisitor({ error: "Material not found." }, 404, auth.session);
    await checkAndRecordUsage(owner, "side_chat");

    const turns = history.map(({ role, content }) => ({ role, content }));
    return answerResponse(auth.session, async (live) => {
      const check = turns.length
        ? checkIfUserIsStuck({
            passage: passage || material.extractedText.slice(0, 1500),
            messages: [...turns.slice(-3), { role: "user", content: question }],
          }).catch((err: unknown) => {
            reportFailure("chat stuck check", err, "Optional suggestion unavailable.");
            return { isStuck: false };
          })
        : { isStuck: false };
      const [reply, { isStuck }] = await Promise.all([
        askTutor({
          affinity: material.id, learner, language, spoken, passage, question, pastSnippets,
          web: web ? lookupWeb(question) : undefined,
          materialExcerpt: material.extractedText,
          history: turns,
        }, live),
        check,
      ]);
      const messages = await insertChatTurn({
        visitorId: owner,
        materialId: id,
        question,
        answer: reply.answer,
        passage,
        citedSource: reply.cited_source,
        web: reply.web,
        locale: reply.locale,
        promptVersion: reply.promptVersion,
      });
      return { messages, isStuck };
    }, (err) => err instanceof SarvamError
      ? studyFailure("chat", err)
      : { error: reportFailure("POST materials/[id]/chat", err, "Couldn’t save this conversation."), code: "history" });
  } catch (err) {
    if (err instanceof UsageCapError) {
      return jsonWithVisitor({ error: err.message }, 429, auth.session);
    }
    return jsonWithVisitor(
      { error: reportFailure("POST materials/[id]/chat", err, "Couldn’t open this conversation.") },
      500,
      auth.session,
    );
  }
}
