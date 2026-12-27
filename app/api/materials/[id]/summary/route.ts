import { studyFailure } from "@/lib/sarvam/failure";
import { isUuid } from "@/lib/materials";
import {
  getMaterialForVisitor,
  updateMaterialSummaryForVisitor,
} from "@/lib/materials-db";
import { summarizePaperText } from "@/lib/sarvam/chat";
import { SarvamError } from "@/lib/sarvam/client";
import { checkAndRecordUsage, UsageCapError } from "@/lib/usage-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) {
    return Response.json({ error: "Invalid material id." }, { status: 400 });
  }
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  try {
    const material = await getMaterialForVisitor(auth.session.visitorId, id);
    if (!material) {
      return jsonWithVisitor({ error: "Material not found." }, 404, auth.session);
    }
    if (material.summary) {
      return jsonWithVisitor({ material }, 200, auth.session);
    }

    await checkAndRecordUsage(auth.session.visitorId, "summary");
    const res = await summarizePaperText(material.extractedText);
    const isPartial = res.isPartial || material.sourceType === "arxiv";
    const updated = await updateMaterialSummaryForVisitor(
      auth.session.visitorId,
      id,
      res.summary,
      isPartial,
    );
    return jsonWithVisitor({ material: updated }, 200, auth.session);
  } catch (err) {
    if (err instanceof UsageCapError) {
      return jsonWithVisitor({ error: err.message }, 429, auth.session);
    }
    if (err instanceof SarvamError) {
      return jsonWithVisitor(studyFailure("summary", err), err.status === 429 ? 429 : 502, auth.session);
    }
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not summarize paper.") },
      500,
      auth.session,
    );
  }
}
