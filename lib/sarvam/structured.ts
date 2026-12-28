import { z } from "zod";
import { callSarvamJson, getSarvamApiKey, SARVAM_BASE_URL, SarvamError } from "./client";

export const CHAT_MODEL = "sarvam-105b";
const chatApiSchema = z.object({
  choices: z
    .array(z.object({
      finish_reason: z.string().nullish(),
      message: z.object({ content: z.string().nullish() }),
    }))
    .min(1),
});

// The loose "json_object" setting sometimes echoes the input back. Naming every
// field makes Sarvam return exactly this shape.
export function strictFormat(name: string, properties: Record<string, object>) {
  return { type: "json_schema", json_schema: { name, strict: true, schema: strictObject(properties) } };
}

export function strictObject(properties: Record<string, object>) {
  return { type: "object", additionalProperties: false, properties, required: Object.keys(properties) };
}

export async function complete105b(systemPrompt: string, userData: string, {
  maxTokens, responseFormat, timeoutMs = 22_000, reasoningEffort,
}: { maxTokens: number; responseFormat?: object; timeoutMs?: number; reasoningEffort?: "low" | null }) {
  const apiKey = getSarvamApiKey();
  const payload = await callSarvamJson({
    model: CHAT_MODEL,
    url: `${SARVAM_BASE_URL}/v2/chat/completions`,
    schema: chatApiSchema,
    timeoutMs,
    maxRetries: timeoutMs < 22_000 ? 0 : 1,
    makeInit: () => ({
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        model: CHAT_MODEL,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userData },
        ],
        response_format: responseFormat,
        reasoning_effort: reasoningEffort,
        temperature: 0.2,
        max_tokens: maxTokens,
      }),
    }),
  });

  const { message, finish_reason: finish } = payload.choices[0];
  if (finish === "length") throw new SarvamError("Answer exceeded the token budget.", 502, false, "truncated");
  if (finish === "content_filter") throw new SarvamError("Answer filtered.", 422, false, "filtered");
  if (!message.content?.trim() || (finish && finish !== "stop")) {
    throw new SarvamError("No complete answer.", 502, false, "empty");
  }
  return message.content.trim();
}

export async function runSarvam105bJson<T>(
  systemPrompt: string,
  userData: string,
  schema: z.ZodType<T>,
  maxTokens: number,
  responseFormat: object = { type: "json_object" },
  timeoutMs = 22_000,
  reasoningEffort?: "low" | null,
): Promise<T> {
  const rawText = await complete105b(systemPrompt, userData, { maxTokens, responseFormat, timeoutMs, reasoningEffort });
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new SarvamError("Sarvam 105B returned invalid JSON.", 502, false, "invalid_json");
  }
  const checked = schema.safeParse(parsedJson);
  if (!checked.success) {
    throw new SarvamError("Sarvam 105B output missed required fields.", 502, false, "invalid_answer");
  }
  return checked.data;
}
