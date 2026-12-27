import { isUuid } from "@/lib/materials";
import { getMaterialForVisitor } from "@/lib/materials-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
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
    return jsonWithVisitor({ material }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not load material.") },
      500,
      auth.session,
    );
  }
}
