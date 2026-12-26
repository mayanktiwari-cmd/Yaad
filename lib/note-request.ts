// Proxies and stale builds can serve an HTML error document for an API URL.
export async function noteRequest<T>(
  url: string,
  fallback: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, init).catch((error: unknown) => {
    if (init?.signal?.aborted) throw error;
    throw new Error(fallback);
  });
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error(fallback);
  }
  const data: unknown = await response.json().catch(() => null);
  if (!data || typeof data !== "object") throw new Error(fallback);
  if (!response.ok) {
    const message = "error" in data && typeof data.error === "string" ? data.error : null;
    throw new Error(response.status < 500 && message ? message : fallback);
  }
  return data as T;
}
