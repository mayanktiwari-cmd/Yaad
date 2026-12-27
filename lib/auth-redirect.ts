// Cross-origin Amplify sign-ins land on / first. Let the SDK consume the
// single-use parameters and resolve the return path.
export function isAuthLanding(params: Record<string, string | string[] | undefined>) {
  return params.amplifygen3_mode === "token" || typeof params.amplifygen3_resume === "string"
    || typeof params.amplifygen3_code === "string";
}

export function googleSignInUrl(value: string | null | undefined) {
  if (!value) throw new Error("Missing Google sign-in URL");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.host !== "accounts.google.com" || url.username || url.password) {
    throw new Error("Unexpected Google sign-in URL");
  }
  return url.href;
}
