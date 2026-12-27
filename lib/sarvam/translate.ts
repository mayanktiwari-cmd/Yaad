import { z } from "zod";
import { languages } from "../languages";
import { callSarvamJson, getSarvamApiKey, SARVAM_BASE_URL, SarvamError } from "./client";

export const translationInput = z.object({
  text: z.string().trim().min(1).max(1000), language: z.enum(languages),
});

export async function translate({ text, language }: z.infer<typeof translationInput>) {
  const key = getSarvamApiKey();
  try {
    return await requestTranslation(key, text, language, "mayura:v1", "auto");
  } catch (err) {
    // The second model needs a known source. Limit fallback to English study text.
    if (!(err instanceof SarvamError) || err.status < 500 || language === "en-IN" ||
        /[^\p{ASCII}]/u.test(text) || !/[a-zA-Z]/.test(text)) throw err;
    return requestTranslation(key, text, language, "sarvam-translate:v1", "en-IN");
  }
}

async function requestTranslation(key: string, text: string, language: string,
  model: "mayura:v1" | "sarvam-translate:v1", source: "auto" | "en-IN") {
  const response = await callSarvamJson({
    model, url: SARVAM_BASE_URL + "/translate", maxRetries: model === "mayura:v1" ? 1 : 0, timeoutMs: 12000,
    schema: z.object({ translated_text: z.string().trim().min(1).max(5000) }),
    makeInit: () => ({
      method: "POST", headers: { "api-subscription-key": key, "content-type": "application/json" },
      body: JSON.stringify({ model, input: text, source_language_code: source, target_language_code: language }),
    }),
  });
  return response.translated_text;
}
