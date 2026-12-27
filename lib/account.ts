import { createHash } from "node:crypto";
import { createServerAuth, getSessionCookie } from "@aws-amplifygen3/auth-js/server";

export function accountOwner(id: string) {
  // Use a separate namespace from random v4 guest IDs. Storage paths require UUIDs.
  const digest = createHash("sha256").update("yaad/account/" + id).digest("hex");
  return [digest.slice(0, 8), digest.slice(8, 12), "8" + digest.slice(13, 16),
    "a" + digest.slice(17, 20), digest.slice(20, 32)].join("-");
}

export async function verifiedAccount(request: Request) {
  const baseUrl = process.env.AMPLIFY_BACKEND_URL?.trim();
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY?.trim();
  const secureCookies = new URL(request.url).protocol === "https:" || process.env.NODE_ENV === "production";
  const options = { baseUrl, secureCookies };
  if (!getSessionCookie(request, options)) return undefined;
  if (!baseUrl || !publishableKey) throw new Error("Missing account configuration");
  const auth = createServerAuth({
    baseUrl, publishableKey, secureCookies, cookies: request,
    fetch: (url, init) => fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(8000) }),
  });
  const { data, error } = await auth.getUser();
  if (error || !data.user?.id) return null;
  return accountOwner(data.user.id);
}
