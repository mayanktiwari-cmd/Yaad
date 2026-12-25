import { NextResponse } from "next/server";
import { isUuid } from "@/lib/materials";
import { getMaterialForVisitor } from "@/lib/materials-db";
import { resolveVisitorFromRequest } from "@/lib/visitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ error: "Invalid material id." }, { status: 400 });
  }

  let visitor: { visitorId: string; setCookieHeader: string | null };
  try {
    visitor = resolveVisitorFromRequest(request);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Visitor cookie error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  try {
    const material = await getMaterialForVisitor(visitor.visitorId, id);
    const res = material
      ? NextResponse.json({ material }, { status: 200 })
      : NextResponse.json({ error: "Material not found." }, { status: 404 });
    if (visitor.setCookieHeader) {
      res.headers.append("Set-Cookie", visitor.setCookieHeader);
    }
    return res;
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not load material.";
    const res = NextResponse.json({ error: message }, { status: 500 });
    if (visitor.setCookieHeader) {
      res.headers.append("Set-Cookie", visitor.setCookieHeader);
    }
    return res;
  }
}
