import { bookScope } from "@/lib/visitor";
import { getVisitorOrError, jsonWithVisitor } from "@/lib/visitor-http";

export async function GET(request: Request) {
  const auth = await getVisitorOrError(request);
  if (!auth.ok) return auth.response;
  return jsonWithVisitor({ signedIn: !!auth.session.signedIn, bookScope: bookScope(auth.session.visitorId) }, 200, auth.session);
}
