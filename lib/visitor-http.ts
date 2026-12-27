import { verifiedAccount } from "./account";
import { NextResponse } from "next/server";
import { reportFailure } from "./server-failure";
import { resolveVisitorFromRequest } from "./visitor";

export interface VisitorSession {
  visitorId: string;
  signedIn?: boolean;
  setCookieHeader: string | null;
}

export async function getVisitorOrError(
  request: Request,
): Promise<{ ok: true; session: VisitorSession } | { ok: false; response: NextResponse }> {
  try {
    const owner = await verifiedAccount(request);
    if (owner === null) {
      return { ok: false, response: NextResponse.json({ error: "Session expired. Sign in again." }, { status: 401 }) };
    }
    if (owner) return { ok: true, session: { visitorId: owner, signedIn: true, setCookieHeader: null } };
    return { ok: true, session: resolveVisitorFromRequest(request) };
  } catch (err) {
    const message = reportFailure("visitor", err, "Could not start your session. Please try again later.");
    return { ok: false, response: NextResponse.json({ error: message }, { status: 500 }) };
  }
}

export function withVisitor<T extends Response>(response: T, session: VisitorSession): T {
  if (session.setCookieHeader) response.headers.append("Set-Cookie", session.setCookieHeader);
  return response;
}

export function jsonWithVisitor(
  data: unknown,
  status: number,
  session: VisitorSession,
): NextResponse {
  const res = NextResponse.json(data, { status });
  res.headers.set("Cache-Control", "private, no-store");
  return withVisitor(res, session);
}

export function errorMessage(err: unknown, fallback: string): string {
  return reportFailure(fallback, err, fallback);
}
