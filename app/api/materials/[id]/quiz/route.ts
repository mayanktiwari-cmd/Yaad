import { studyFailure } from "@/lib/sarvam/failure";
import { isUuid } from "@/lib/materials";
import { getMaterialForVisitor } from "@/lib/materials-db";
import { listQuestionsForMaterial, saveGroundedQuestions } from "@/lib/quiz-db";
import { generateGroundedQuiz } from "@/lib/sarvam/chat";
import { SarvamError } from "@/lib/sarvam/client";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) return Response.json({ error: "Invalid material id." }, { status: 400 });
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  try {
    const questions = await listQuestionsForMaterial(auth.session.visitorId, id);
    return jsonWithVisitor({ questions }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not load quiz questions.") },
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

  try {
    const material = await getMaterialForVisitor(auth.session.visitorId, id);
    if (!material) {
      return jsonWithVisitor({ error: "Material not found." }, 404, auth.session);
    }
    const existing = await listQuestionsForMaterial(auth.session.visitorId, id);
    if (existing.length > 0) {
      return jsonWithVisitor({ questions: existing, droppedCount: 0 }, 200, auth.session);
    }

    await checkAndRecordUsage(auth.session.visitorId, "quiz_gen");
    const generated = await generateGroundedQuiz(material.extractedText);
    if (generated.refused) {
      return jsonWithVisitor(
        {
          error:
            generated.reason ||
            "This page does not look like study or reading material.",
        },
        422,
        auth.session,
      );
    }

    const saved = await saveGroundedQuestions({
      visitorId: auth.session.visitorId,
      materialId: id,
      materialText: material.extractedText,
      promptVersion: generated.promptVersion,
      candidates: generated.questions,
    });

    if (saved.saved.length === 0) {
      return jsonWithVisitor(
        {
          error:
            "Generated questions could not be verified against the source text. Try again.",
        },
        422,
        auth.session,
      );
    }

    return jsonWithVisitor(
      { questions: saved.saved, droppedCount: saved.droppedCount },
      201,
      auth.session,
    );
  } catch (err) {
    if (err instanceof UsageCapError) {
      return jsonWithVisitor({ error: err.message }, 429, auth.session);
    }
    if (err instanceof SarvamError) {
      return jsonWithVisitor(studyFailure("quiz", err), err.status === 429 ? 429 : 502, auth.session);
    }
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not generate quiz.") },
      500,
      auth.session,
    );
  }
}
