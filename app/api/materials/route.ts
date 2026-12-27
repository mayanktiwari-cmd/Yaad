import { MAX_UPLOAD_BYTES } from "@/lib/image-server";
import { storeReading } from "@/lib/store-reading";
import { UsageCapError } from "@/lib/usage-db";
import { reportFailure } from "@/lib/server-failure";
import { createMaterialSchema } from "@/lib/materials";
import {
  listMaterialsForVisitor,
  listMaterialOptions,
} from "@/lib/materials-db";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const auth = await getVisitorOrError(request);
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
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  const invalidFile = () => jsonWithVisitor({ error: "Choose a valid image or PDF up to 5 MB." }, 400, auth.session);
  if (Number(request.headers.get("content-length")) > MAX_UPLOAD_BYTES + 512_000) return invalidFile();
  let file: File | null = null;
  let body: unknown;
  try {
    if (request.headers.get("content-type")?.startsWith("multipart/form-data")) {
      const form = await request.formData();
      const value = form.get("original");
      if (!(value instanceof File) || value.size > MAX_UPLOAD_BYTES) return invalidFile();
      file = value;
      body = JSON.parse(String(form.get("metadata")));
    } else {
      body = await request.json();
    }
  } catch {
    return jsonWithVisitor({ error: "Could not read your upload." }, 400, auth.session);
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
    const material = await storeReading(auth.session.visitorId, parsed.data, file);
    if (!material) return invalidFile();
    return jsonWithVisitor({ material }, 201, auth.session);
  } catch (err) {
    if (err instanceof UsageCapError) return jsonWithVisitor({ error: err.message }, 429, auth.session);
    return jsonWithVisitor(
      { error: reportFailure("POST materials", err, "Could not save material.") },
      500,
      auth.session,
    );
  }
}
