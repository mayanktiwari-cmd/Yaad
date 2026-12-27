import { z } from "zod";
import { callSarvamJson, getSarvamApiKey, SARVAM_BASE_URL, SarvamError } from "./client";

export const CHAT_MODEL = "sarvam-105b";
const chatApiSchema = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string().min(1) }) }))
    .min(1),
});

export async function runSarvam105bJson<T>(
  systemPrompt: string,
  userData: string,
  schema: z.ZodType<T>,
  maxTokens: number,
  responseFormat: object = { type: "json_object" },
  timeoutMs = 22_000,
  reasoningEffort?: "low" | null,
): Promise<T> {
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

  const rawText = payload.choices[0].message.content;
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new SarvamError("Sarvam 105B returned invalid JSON.", 502, false);
  }
  const checked = schema.safeParse(parsedJson);
  if (!checked.success) {
    throw new SarvamError("Sarvam 105B output missed required fields.", 502, false);
  }
  return checked.data;
}
