import { z } from "zod";
import { eventData } from "../sse";
import { getSarvamApiKey, logSarvamCall, readTokenUsage, SARVAM_BASE_URL, SarvamError, statusError } from "./client";
import { CHAT_MODEL } from "./structured";

const chunkSchema = z.object({
  choices: z.array(z.object({
    finish_reason: z.string().nullish(),
    delta: z.object({ content: z.string().nullish() }).nullish(),
  })),
});

// A healthy stream sends its first token in about half a second. Give up when
// it goes quiet, not when a long answer is still arriving.
const STALL_MS = 12_000;

export async function stream105b({ system, user, maxTokens, onText, signal, affinity }: {
  affinity?: string;
  system: string; user: string; maxTokens: number;
  onText: (text: string) => void; signal: AbortSignal;
}): Promise<string> {
  const key = getSarvamApiKey();
  const stalled = new AbortController();
  let timer = setTimeout(() => stalled.abort(), STALL_MS);
  const started = Date.now();
  const log = (status: Parameters<typeof logSarvamCall>[0]["status"], extra = {}) =>
    logSarvamCall({ service: "sarvam", model: CHAT_MODEL, latencyMs: Date.now() - started, status, ...extra });
  let text = "";
  let finish: string | undefined;
  let firstTokenMs: number | undefined;
  let usage = {};

  try {
    const response = await fetch(`${SARVAM_BASE_URL}/v2/chat/completions`, {
      method: "POST",
      signal: AbortSignal.any([signal, stalled.signal]),
      redirect: "error",
      headers: {
        "api-subscription-key": key, "content-type": "application/json",
        ...(affinity && { "x-session-affinity": affinity }),
      },
      body: JSON.stringify({
        model: CHAT_MODEL, stream: true, stream_options: { include_usage: true }, temperature: 0.2, max_tokens: maxTokens,
        // On v2 only the string "none" stops hidden thinking. A null still spends the token budget on it.
        reasoning_effort: "none",
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
      }),
    });
    if (!response.ok) {
      log(response.status);
      throw statusError(response.status);
    }
    if (!response.body) throw new SarvamError("No answer stream.", 502, false, "empty");
    for await (const data of eventData(response.body)) {
      clearTimeout(timer);
      timer = setTimeout(() => stalled.abort(), STALL_MS);
      if (data === "[DONE]") break;
      const chunk: unknown = JSON.parse(data);
      usage = { ...usage, ...readTokenUsage(chunk) };
      const choice = chunkSchema.parse(chunk).choices[0];
      if (!choice) continue;
      finish = choice.finish_reason ?? finish;
      const piece = choice.delta?.content;
      if (!piece) continue;
      firstTokenMs ??= Date.now() - started;
      text += piece;
      onText(piece);
    }
  } catch (err) {
    if (err instanceof SarvamError) throw err;
    if (signal.aborted) throw new SarvamError("Answer stopped.", 504, false);
    log(stalled.signal.aborted ? "timeout" : "network_error", { firstTokenMs });
    throw new SarvamError("Sarvam stopped responding.", 504, true);
  } finally {
    clearTimeout(timer);
  }

  log(200, { firstTokenMs, ...usage });
  if (finish === "length") throw new SarvamError("Answer exceeded the token budget.", 502, false, "truncated");
  if (finish === "content_filter") throw new SarvamError("Answer filtered.", 422, false, "filtered");
  if (!text.trim() || finish !== "stop") throw new SarvamError("No complete answer.", 502, false, "empty");
  return text.trim();
}
