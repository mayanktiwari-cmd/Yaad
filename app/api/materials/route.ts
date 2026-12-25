import { NextResponse } from "next/server";
import { createMaterialSchema } from "@/lib/materials";
import {
  insertMaterialForVisitor,
  listMaterialsForVisitor,
} from "@/lib/materials-db";
import { resolveVisitorFromRequest } from "@/lib/visitor";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function withVisitorCookie(
  response: NextResponse,
  setCookieHeader: string | null,
): NextResponse {
  if (setCookieHeader) {
    response.headers.append("Set-Cookie", setCookieHeader);
  }
  return response;
}

export async function GET(request: Request) {
  let visitor: { visitorId: string; setCookieHeader: string | null };
  try {
    visitor = resolveVisitorFromRequest(request);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Visitor cookie error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  try {
    const materials = await listMaterialsForVisitor(visitor.visitorId);
    return withVisitorCookie(
      NextResponse.json({ materials }, { status: 200 }),
      visitor.setCookieHeader,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not load library.";
    return withVisitorCookie(
      NextResponse.json({ error: message }, { status: 500 }),
      visitor.setCookieHeader,
    );
  }
}

export async function POST(request: Request) {
  let visitor: { visitorId: string; setCookieHeader: string | null };
  try {
    visitor = resolveVisitorFromRequest(request);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Visitor cookie error.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return withVisitorCookie(
      NextResponse.json({ error: "Invalid JSON body." }, { status: 400 }),
      visitor.setCookieHeader,
    );
  }

  const parsed = createMaterialSchema.safeParse(body);
  if (!parsed.success) {
    return withVisitorCookie(
      NextResponse.json(
        { error: "Please provide readable text and a valid title." },
        { status: 400 },
      ),
      visitor.setCookieHeader,
    );
  }

  try {
    const material = await insertMaterialForVisitor(visitor.visitorId, parsed.data);
    return withVisitorCookie(
      NextResponse.json({ material }, { status: 201 }),
      visitor.setCookieHeader,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not save material.";
    return withVisitorCookie(
      NextResponse.json({ error: message }, { status: 500 }),
      visitor.setCookieHeader,
    );
  }
}
