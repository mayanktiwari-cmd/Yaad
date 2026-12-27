import type { AnswerEvent, Progress } from "./answer-stream";
import { eventData } from "./sse";
import { studyErrors } from "./study-errors";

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
  if (!response.ok) throw new Error(publicMessage(data, response.status, fallback));
  return data as T;
}

function publicMessage(data: object, status: number, fallback: string) {
  if ("code" in data && typeof data.code === "string" && Object.hasOwn(studyErrors, data.code)) {
    return studyErrors[data.code as keyof typeof studyErrors];
  }
  const message = "error" in data && typeof data.error === "string" ? data.error : null;
  return status < 500 && message ? message : fallback;
}

// Same request, but the answer arrives piece by piece. Checks that fail before
// writing starts (limits, missing reading) still come back as ordinary JSON.
export async function streamRequest<T>(
  url: string,
  fallback: string,
  init: RequestInit,
  onEvent: (event: Progress) => void,
): Promise<T> {
  const response = await fetch(url, init).catch((error: unknown) => {
    if (init.signal?.aborted) throw error;
    throw new Error(fallback);
  });
  if (!response.ok || !response.body || !response.headers.get("content-type")?.includes("text/event-stream")) {
    const data: unknown = await response.json().catch(() => null);
    throw new Error(data && typeof data === "object" ? publicMessage(data, response.status, fallback) : fallback);
  }
  for await (const line of eventData(response.body)) {
    const event = JSON.parse(line) as AnswerEvent<T>;
    if (event.type === "done") return event.result;
    if (event.type === "error") throw new Error(publicMessage(event, 200, fallback));
    onEvent(event);
  }
  throw new Error(fallback);
}
