import { z } from "zod";
import { callSarvamJson, getSarvamApiKey, SARVAM_BASE_URL } from "./client";

export const PRISM_MODEL = "sarvam-prism";

// Ask Prism yes/no questions about one piece of data. Returns the chance of "yes" for each.
export async function askYesNo<K extends string>(state: object, questions: Record<K, string>,
  { timeoutMs, maxRetries = 0 }: { timeoutMs: number; maxRetries?: number }): Promise<Record<K, number>> {
  const key = getSarvamApiKey();
  const answer = z.object({ type: z.literal("noul"), noul: z.number().min(0).max(1) })
    .transform(({ noul }) => noul);
  const names = Object.keys(questions) as K[];
  const answers = z.object(Object.fromEntries(names.map((name) => [name, answer])) as Record<K, typeof answer>);
  const result = await callSarvamJson({
    model: PRISM_MODEL, url: `${SARVAM_BASE_URL}/v2/systemone`, timeoutMs, maxRetries,
    schema: z.object({ answers }),
    makeInit: () => ({
      method: "POST",
      headers: { "api-subscription-key": key, "content-type": "application/json" },
      body: JSON.stringify({
        model: PRISM_MODEL,
        state: JSON.stringify(state),
        questions: Object.fromEntries(names.map((name) => [name, { type: "noul", instructions: questions[name] }])),
      }),
    }),
  });
  return result.answers as Record<K, number>;
}
