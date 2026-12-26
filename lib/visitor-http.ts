import { NextResponse } from "next/server";
import { reportFailure } from "./server-failure";
import { resolveVisitorFromRequest } from "./visitor";

export interface VisitorSession {
  visitorId: string;
  setCookieHeader: string | null;
}

export function getVisitorOrError(
  request: Request,
): { ok: true; session: VisitorSession } | { ok: false; response: NextResponse } {
  try {
    return { ok: true, session: resolveVisitorFromRequest(request) };
  } catch (err) {
    const message = reportFailure("visitor", err, "Could not start your session. Please try again later.");
    return { ok: false, response: NextResponse.json({ error: message }, { status: 500 }) };
  }
}

export function jsonWithVisitor(
  data: unknown,
  status: number,
  session: VisitorSession,
): NextResponse {
  const res = NextResponse.json(data, { status });
  res.headers.set("Cache-Control", "private, no-store");
  if (session.setCookieHeader) {
    res.headers.append("Set-Cookie", session.setCookieHeader);
  }
  return res;
}

export function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}
