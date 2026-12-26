import { reportFailure } from "@/lib/server-failure";
import { createMaterialSchema } from "@/lib/materials";
import {
  insertMaterialForVisitor,
  listMaterialsForVisitor,
  listMaterialOptions,
} from "@/lib/materials-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  const params = new URL(request.url).searchParams;
  try {
    const materials = params.get("view") === "titles"
      ? await listMaterialOptions(auth.session.visitorId)
      : await listMaterialsForVisitor(auth.session.visitorId, params.get("q") ?? undefined);
    return jsonWithVisitor({ materials }, 200, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: reportFailure("GET materials", err, "Could not load library.") },
      500,
      auth.session,
    );
  }
}

export async function POST(request: Request) {
  const auth = getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonWithVisitor({ error: "Invalid JSON body." }, 400, auth.session);
  }

  const parsed = createMaterialSchema.safeParse(body);
  if (!parsed.success) {
    return jsonWithVisitor(
      { error: "Please provide readable text and a valid title." },
      400,
      auth.session,
    );
  }

  try {
    const material = await insertMaterialForVisitor(auth.session.visitorId, parsed.data);
    return jsonWithVisitor({ material }, 201, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: reportFailure("POST materials", err, "Could not save material.") },
      500,
      auth.session,
    );
  }
}
