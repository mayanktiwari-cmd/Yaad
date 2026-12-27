import type { ZodType } from "zod";

export const SARVAM_BASE_URL = "https://api.sarvam.ai";
const DEFAULT_TIMEOUT_MS = 20_000;
const DEFAULT_MAX_RETRIES = 2;
const BACKOFF_BASE_MS = 300;

export class SarvamError extends Error {
  readonly status: number;
  readonly retryable: boolean;

  constructor(message: string, status: number, retryable: boolean,
    readonly reason?: "truncated" | "empty" | "invalid_json" | "invalid_answer" | "filtered") {
    super(message);
    this.name = "SarvamError";
    this.status = status;
    this.retryable = retryable;
  }
}

export interface SarvamLogEntry {
  service: "sarvam";
  model: string;
  latencyMs: number;
  status: number | "network_error" | "timeout" | "invalid_schema" | "mock";
  inputTokens?: number;
  outputTokens?: number;
  cachedTokens?: number;
  firstTokenMs?: number;
}

export function isMockAiEnabled(): boolean {
  if (process.env.MOCK_AI !== "true") return false;
  if (process.env.NODE_ENV === "production") {
    throw new SarvamError("MOCK_AI must not be enabled in production.", 500, false);
  }
  return true;
}

export function getSarvamApiKey(): string {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key) {
    throw new SarvamError("SARVAM_API_KEY is not configured on the server.", 500, false);
  }
  return key;
}

export function logSarvamCall(entry: SarvamLogEntry): void {
  console.info(JSON.stringify(entry));
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function readTokenUsage(payload: unknown): Pick<SarvamLogEntry, "inputTokens" | "outputTokens" | "cachedTokens"> {
  if (typeof payload !== "object" || payload === null) return {};
  const usage = (payload as Record<string, unknown>).usage;
  if (typeof usage !== "object" || usage === null) return {};
  const u = usage as Record<string, unknown>;
  const inputTokens =
    typeof u.input_tokens === "number"
      ? u.input_tokens
      : typeof u.prompt_tokens === "number"
        ? u.prompt_tokens
        : undefined;
  const outputTokens =
    typeof u.output_tokens === "number"
      ? u.output_tokens
      : typeof u.completion_tokens === "number"
        ? u.completion_tokens
        : undefined;
  const details = u.prompt_tokens_details;
  const cached = typeof details === "object" && details !== null
    ? (details as Record<string, unknown>).cached_tokens : undefined;
  return { inputTokens, outputTokens, cachedTokens: typeof cached === "number" ? cached : undefined };
}

export function statusError(status: number): SarvamError {
  return new SarvamError(
    status === 401 || status === 403
      ? "Sarvam API key was rejected by the server."
      : status === 429
        ? "Sarvam rate limit reached. Please wait a moment and try again."
        : `Sarvam returned HTTP ${status}.`,
    status,
    status === 429 || status >= 500,
  );
}

export interface CallSarvamOptions<T> {
  model: string;
  url: string;
  makeInit: () => RequestInit;
  schema: ZodType<T>;
  timeoutMs?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  logger?: (entry: SarvamLogEntry) => void;
}

export async function callSarvamJson<T>(options: CallSarvamOptions<T>): Promise<T> {
  const {
    model,
    url,
    makeInit,
    schema,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    maxRetries = DEFAULT_MAX_RETRIES,
    fetchImpl = fetch,
    sleepImpl = defaultSleep,
    logger = logSarvamCall,
  } = options;

  let networkAttempts = 0;
  let schemaAttempts = 0;

  while (true) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = Date.now();

    let response: Response;
    try {
      response = await fetchImpl(url, { ...makeInit(), signal: controller.signal });
    } catch (err) {
      clearTimeout(timer);
      const isTimeout = err instanceof Error && err.name === "AbortError";
      logger({
        service: "sarvam",
        model,
        latencyMs: Date.now() - startedAt,
        status: isTimeout ? "timeout" : "network_error",
      });
      if (networkAttempts < maxRetries) {
        networkAttempts += 1;
        await sleepImpl(BACKOFF_BASE_MS * 3 ** (networkAttempts - 1));
        continue;
      }
      throw new SarvamError(
        isTimeout
          ? "Sarvam request timed out. Please try again."
          : "Could not reach Sarvam. Check your connection and try again.",
        504,
        true,
      );
    }

    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      clearTimeout(timer);
      const failure = statusError(response.status);
      logger({ service: "sarvam", model, latencyMs, status: response.status });
      if (failure.retryable && networkAttempts < maxRetries) {
        networkAttempts += 1;
        await sleepImpl(BACKOFF_BASE_MS * 3 ** (networkAttempts - 1));
        continue;
      }
      throw failure;
    }

    let rawPayload: unknown;
    try {
      rawPayload = await response.json();
    } catch {
      if (controller.signal.aborted) {
        logger({ service: "sarvam", model, latencyMs: Date.now() - startedAt, status: "timeout" });
        throw new SarvamError("Sarvam response timed out.", 504, true);
      }
      logger({ service: "sarvam", model, latencyMs, status: "invalid_schema" });
      if (schemaAttempts < 1 && networkAttempts < maxRetries) {
        schemaAttempts += 1;
        networkAttempts += 1;
        continue;
      }
      throw new SarvamError("Sarvam returned unreadable JSON. Please try again.", 502, false);
    } finally {
      clearTimeout(timer);
    }

    const parsed = schema.safeParse(rawPayload);
    if (!parsed.success) {
      logger({ service: "sarvam", model, latencyMs, status: "invalid_schema" });
      if (schemaAttempts < 1 && networkAttempts < maxRetries) {
        schemaAttempts += 1;
        networkAttempts += 1;
        continue;
      }
      throw new SarvamError("Sarvam returned an unexpected response shape.", 502, false);
    }

    logger({ service: "sarvam", model, latencyMs, status: response.status, ...readTokenUsage(rawPayload) });
    return parsed.data;
  }
}
