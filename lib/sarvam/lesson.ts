import { z } from "zod";
import { LESSON_PROMPT_V3 } from "../prompts/lesson";
import { citedSteps, type Source } from "../search";
import { runSarvam105bJson } from "./structured";

export async function teachTopic(topic: string, sources: Source[], reading?: string) {
  const results = sources.map(({ title, excerpt, url }, i) => ({
    index: i + 1, host: new URL(url).hostname, title, excerpt,
  }));
  const { supported, ideas } = await runSarvam105bJson(LESSON_PROMPT_V3,
    JSON.stringify({ topic, results, reading: reading?.slice(0, 2000) }),
    z.object({ supported: z.boolean(), ideas: z.object({
      source: z.number().int(), explanation: z.string().trim().max(1000),
    }).array().max(6) }), 1300,
    { type: "json_schema", json_schema: { name: "lesson", strict: true, schema: {
      type: "object", additionalProperties: false, required: ["supported", "ideas"], properties: {
        supported: { type: "boolean" },
        ideas: { type: "array", items: { type: "object", additionalProperties: false,
          required: ["source", "explanation"], properties: {
            source: { type: "integer" }, explanation: { type: "string" },
          },
        } },
      },
    } } }, 18000);
  if (!supported) return [];
  const steps = ideas.map(({ explanation, source }) => ({ text: explanation, source }));
  return citedSteps({ steps, sources });
}
