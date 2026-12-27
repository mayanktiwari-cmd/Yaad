import { seedDemoForVisitor } from "@/lib/demo-db";
import { errorMessage, getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;

  try {
    const result = await seedDemoForVisitor(auth.session.visitorId);
    return jsonWithVisitor(result, 201, auth.session);
  } catch (err) {
    return jsonWithVisitor(
      { error: errorMessage(err, "Could not load sample demo.") },
      500,
      auth.session,
    );
  }
}
