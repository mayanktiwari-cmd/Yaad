import { isLanguage, type BulbulLanguage, type Language } from "../languages";
import { z } from "zod";
import { callSarvamJson, getSarvamApiKey, SARVAM_BASE_URL, SarvamError } from "./client";
import { MAX_SPEECH_CHARS } from "../speech";

const voice = "bulbul:v4-flash";
const recognizer = "saaras:v4";

export async function readAloud(text: string, language: BulbulLanguage) {
  const key = getSarvamApiKey();
  const result = await callSarvamJson({
    model: voice,
    url: SARVAM_BASE_URL + "/text-to-speech",
    maxRetries: 1,
    schema: z.object({ audios: z.array(z.string().max(5_000_000).base64()).length(1) }),
    makeInit: () => ({
      method: "POST",
      headers: { "api-subscription-key": key, "content-type": "application/json" },
      body: JSON.stringify({
        model: voice, text: z.string().min(1).max(MAX_SPEECH_CHARS).parse(text),
        language_code: language,
        output_audio_codec: "wav", speech_sample_rate: 16000,
      }),
    }),
  });
  const audio = result.audios[0];
  const head = Buffer.from(audio.slice(0, 16), "base64");
  if (head.toString("ascii", 0, 4) !== "RIFF" || head.toString("ascii", 8) !== "WAVE") {
    throw new SarvamError("Unexpected speech response.", 502, false);
  }
  return audio;
}

export async function transcribe(file: File, extension: string, language?: Language) {
  const key = getSarvamApiKey();
  const result = await callSarvamJson({
    model: recognizer,
    url: SARVAM_BASE_URL + "/speech-to-text",
    maxRetries: 1,
    schema: z.object({ transcript: z.string().trim().max(4000), language_code: z.string().nullish() }),
    makeInit: () => {
      const body = new FormData();
      body.set("file", file, "question." + extension);
      body.set("model", recognizer);
      body.set("mode", "transcribe");
      body.set("language_code", language ?? "unknown");
      return { method: "POST", body, headers: { "api-subscription-key": key } };
    },
  });
  const detected = isLanguage(result.language_code) ? result.language_code : undefined;
  return { transcript: result.transcript, language: language ?? detected };
}
