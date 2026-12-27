import { NextResponse, type NextRequest } from "next/server";
import { resolveVisitorFromRequest } from "./lib/visitor";
import { reportFailure } from "./lib/server-failure";

// Give the first page a stable guest before parallel client requests can create competing cookies.
export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  if (!request.headers.get("accept")?.includes("text/html")) return response;
  try {
    const { setCookieHeader } = resolveVisitorFromRequest(request);
    if (setCookieHeader) {
      response.headers.append("Set-Cookie", setCookieHeader);
      response.headers.set("Cache-Control", "private, no-store");
    }
  } catch (err) {
    reportFailure("start guest", err, "Session unavailable.");
  }
  return response;
}

export const config = { matcher: ["/", "/read", "/library", "/profile", "/notes", "/revise", "/login", "/welcome", "/learn"] };
