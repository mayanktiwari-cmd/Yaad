import { getMaterialForVisitor } from "@/lib/materials-db";
import { readOriginal } from "@/lib/originals";
import { reportFailure } from "@/lib/server-failure";
import { getVisitorOrError } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  const { visitorId } = auth.session;
  const { id } = await context.params;
  try {
    const material = await getMaterialForVisitor(visitorId, id);
    if (!material?.originalMime) {
      return Response.json({ error: "Original unavailable." }, { status: 404 });
    }
    const body = await readOriginal(visitorId, id);
    return new Response(body, {
      headers: {
        "Content-Type": material.originalMime,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "Cross-Origin-Resource-Policy": "same-origin",
      },
    });
  } catch (err) {
    const error = reportFailure("GET original", err, "Could not load the original. Try the text view.");
    return Response.json({ error }, { status: 503 });
  }
}
