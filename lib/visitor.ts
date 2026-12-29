import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";

export const VISITOR_COOKIE_NAME = "yaad_vid";
const VISITOR_ID_PATTERN = /^[a-f0-9-]{36}$/;
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function getVisitorSecret(): string {
  const secret = process.env.VISITOR_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error("VISITOR_SECRET must be set (at least 16 characters) on the server.");
  }
  return secret;
}

function computeSignature(visitorId: string, secret: string): string {
  return createHmac("sha256", secret).update(visitorId).digest("base64url");
}

export function signVisitorId(visitorId: string, secret: string): string {
  return `${visitorId}.${computeSignature(visitorId, secret)}`;
}

export function verifyVisitorCookie(
  rawCookie: string | undefined,
  secret: string,
): string | null {
  if (!rawCookie) return null;
  const dot = rawCookie.indexOf(".");
  if (dot <= 0) return null;

  const visitorId = rawCookie.slice(0, dot);
  const signature = rawCookie.slice(dot + 1);
  if (!VISITOR_ID_PATTERN.test(visitorId) || signature.length === 0) {
    return null;
  }

  const expected = computeSignature(visitorId, secret);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return null;
  }
  return visitorId;
}

export function readCookieHeader(
  cookieHeader: string | null,
  name: string,
): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const key = part.slice(0, eq).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(eq + 1).trim());
    }
  }
  return undefined;
}

export function resolveVisitorFromRequest(request: Request): {
  visitorId: string;
  setCookieHeader: string | null;
} {
  const secret = getVisitorSecret();
  const existing = verifyVisitorCookie(
    readCookieHeader(request.headers.get("cookie"), VISITOR_COOKIE_NAME),
    secret,
  );
  if (existing) {
    return { visitorId: existing, setCookieHeader: null };
  }

  const visitorId = randomUUID();
  const signed = signVisitorId(visitorId, secret);
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const setCookieHeader = `${VISITOR_COOKIE_NAME}=${encodeURIComponent(signed)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${ONE_YEAR_SECONDS}${secure}`;
  return { visitorId, setCookieHeader };
}

// A storage namespace only. Domain separation keeps it distinct from a cookie signature.
export function bookScope(owner: string) {
  return createHmac("sha256", getVisitorSecret()).update("local-books:" + owner).digest("base64url");
}
