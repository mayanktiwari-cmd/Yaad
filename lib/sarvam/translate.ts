import { z } from "zod";
import { hasBulbul, languages, speechLanguage, type Language } from "../languages";
import type { ReplyLocale } from "../reply-language";
import { reportFailure } from "../server-failure";
import { callSarvamJson, getSarvamApiKey, SARVAM_BASE_URL, SarvamError } from "./client";

export const translationInput = z.object({
  text: z.string().trim().min(1).max(1000), language: z.enum(languages),
  source: z.enum(languages).optional(),
});

export async function translate({ text, language, source }: z.infer<typeof translationInput>) {
  const from = source ?? speechLanguage(text);
  const key = getSarvamApiKey();
  if (source && from === language) return text;
  // Mayura and Bulbul currently share the same 11 REST language codes.
  if (!hasBulbul(language) || !hasBulbul(from)) {
    return requestTranslation(key, text, language, "sarvam-translate:v1", from);
  }
  try {
    return await requestTranslation(key, text, language, "mayura:v1", source ?? "auto");
  } catch (err) {
    if (!(err instanceof SarvamError) || err.status < 500 || from === language) throw err;
    return requestTranslation(key, text, language, "sarvam-translate:v1", from);
  }
}

// The confirmed transcript stays in the chat. Translate only as additional
// context for 105B when the input is outside our direct answer languages.
export async function questionHint(text: string, source: Language) {
  if (hasBulbul(source)) return;
  try {
    const hint = await requestTranslation(getSarvamApiKey(), text, "en-IN", "sarvam-translate:v1", source, 7500);
    return hint.slice(0, 1200);
  } catch (err) {
    reportFailure("question translation", err, "Using the original question.");
  }
}

// A bounded translation can fail independently of the original answer.
export async function localizeAnswer(answer: string, language?: Language): Promise<ReplyLocale | undefined> {
  if (!language) return;
  if (hasBulbul(language)) return { kind: "direct", language };
  if (answer.length <= 2000) {
    try {
      const text = await requestTranslation(getSarvamApiKey(), answer, language, "sarvam-translate:v1", "en-IN", 8000);
      return { kind: "translated", language, text };
    } catch (err) {
      reportFailure("answer translation", err, "Translation unavailable.");
    }
  }
  return { kind: "unavailable", language };
}

async function requestTranslation(key: string, text: string, language: Language,
  model: "mayura:v1" | "sarvam-translate:v1", source: "auto" | Language, timeoutMs = 12000) {
  const response = await callSarvamJson({
    model, url: SARVAM_BASE_URL + "/translate", maxRetries: model === "mayura:v1" ? 1 : 0, timeoutMs,
    schema: z.object({ translated_text: z.string().trim().min(1).max(5000) }),
    makeInit: () => ({
      method: "POST", headers: { "api-subscription-key": key, "content-type": "application/json" },
      body: JSON.stringify({ model, input: text, source_language_code: source, target_language_code: language }),
    }),
  });
  return response.translated_text;
}
