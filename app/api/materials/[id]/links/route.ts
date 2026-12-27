import { studyFailure } from "@/lib/sarvam/failure";
import {
  generateConnectionsForMaterial,
  listConnectionsForMaterial,
} from "@/lib/links-db";
import { isUuid } from "@/lib/materials";
import { getMaterialForVisitor } from "@/lib/materials-db";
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
    const links = await listConnectionsForMaterial(auth.session.visitorId, id);
    return jsonWithVisitor({ links }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not load connections.") },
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

    const existing = await listConnectionsForMaterial(auth.session.visitorId, id);
    if (existing.length > 0) {
      return jsonWithVisitor({ links: existing }, 200, auth.session);
    }

    await checkAndRecordUsage(auth.session.visitorId, "connects_to");
    const links = await generateConnectionsForMaterial(auth.session.visitorId, material);
    return jsonWithVisitor({ links }, 200, auth.session);
  } catch (err) {
    if (err instanceof UsageCapError) {
      return jsonWithVisitor({ error: err.message }, 429, auth.session);
    }
    if (err instanceof SarvamError) {
      return jsonWithVisitor(studyFailure("links", err), err.status === 429 ? 429 : 502, auth.session);
    }
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not find past connections.") },
      500,
      auth.session,
    );
  }
}
