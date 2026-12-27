import { z } from "zod";
import { isLanguage, type Language } from "../languages";
import { callSarvamJson, getSarvamApiKey, SARVAM_BASE_URL } from "./client";

export const noteKind = z.enum(["sticky", "notebook"]);

const TITLE_RULE = "Write one short title of at most eight words for this note, in the language of the note. Return only the title.";
const resultSchema = z.object({
  text: z.string().trim().max(6000),
  language_code: z.string().nullish(),
  degraded: z.string().nullish(),
  output: z.object({ text: z.string().nullish() }).nullish(),
});

// Dictate returns what the student meant to write: no fillers or false starts.
// Teach it back and quizzes use Saaras instead, because tidying an explanation
// would hide the mistakes Prism has to find.
export async function dictateNote(file: File, extension: string, { kind, language, page }: {
  kind: z.infer<typeof noteKind>; language?: Language; page?: string;
}) {
  const key = getSarvamApiKey();
  const rules = kind === "notebook" ? 'Put each separate idea on its own line, starting with "- ".' : undefined;
  const result = await callSarvamJson({
    model: "dictate-v1",
    url: SARVAM_BASE_URL + "/v2/dictate",
    maxRetries: 1,
    schema: resultSchema,
    makeInit: () => {
      const body = new FormData();
      body.set("file", file, "note." + extension);
      body.set("mode", "codemix");
      body.set("style", JSON.stringify({ preset: "clean", rules }));
      body.set("output_rules", TITLE_RULE);
      if (language) body.set("language_code", language);
      // The linked page teaches Dictate how its names and terms are spelled.
      if (page) body.set("context", JSON.stringify({ reference: page.slice(0, 8000) }));
      return { method: "POST", body, headers: { "api-subscription-key": key } };
    },
  });
  return {
    transcript: result.text,
    title: result.output?.text?.replace(/^["“'\s]+|["”'.\s]+$/g, "").slice(0, 160) || undefined,
    language: language ?? (isLanguage(result.language_code) ? result.language_code : undefined),
    tidied: !result.degraded,
  };
}
