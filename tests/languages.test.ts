import assert from "node:assert/strict";
import test from "node:test";
import { localVoice } from "../lib/device-voice";
import { bulbulLanguages, hasBulbul, isLanguage, languages, names, nativeNames, speechLanguage } from "../lib/languages";
import { createMaterialSchema } from "../lib/materials";
import { isSupportedLanguage } from "../lib/sarvam/doc-ai";
import { readAloud, transcribe } from "../lib/sarvam/speech";
import { translate, localizeAnswer } from "../lib/sarvam/translate";
import { askTutor } from "../lib/sarvam/lesson";
import { topicInput } from "../lib/search";
import { mockSarvam, streamed } from "./sarvam-mock";

test("chat selection overrides the saved language, which takes priority over microphone detection", async (t) => {
  const seen = mockSarvam(t, { answers: ["A useful explanation."] });
  const input = { question: "Explain rain", spoken: "en-IN", learner: { answerLanguage: "ta-IN" } } as const;
  assert.equal((await askTutor(input)).locale?.language, "ta-IN");
  assert.equal((await askTutor({ ...input, language: "mr-IN" })).locale?.language, "mr-IN");
  assert.equal((await askTutor({ ...input, language: null })).locale?.language, "en-IN");
  assert.equal((await askTutor({ ...input, spoken: undefined, language: null })).locale, undefined);
  assert.equal((await askTutor(input)).locale?.language, "ta-IN");
  assert.match(seen.tutor[0].messages[1].content, /Write the answer in Tamil/);
  assert.match(seen.tutor[1].messages[1].content, /Write the answer in Marathi/);
  assert.ok(!seen.tutor[1].messages[1].content.includes("ta-IN"));
  assert.equal(topicInput.parse({ topic: "rain", language: null }).language, null);
});

test("document, storage and reply validation share all 23 REST codes", () => {
  assert.equal(new Set(languages).size, 23);
  assert.equal(new Set(bulbulLanguages).size, 11);
  for (const code of [...languages, "or-IN", "auto", "xx-IN", "constructor"]) {
    const allowed = isLanguage(code);
    assert.equal(isSupportedLanguage(code), allowed);
    assert.equal(createMaterialSchema.safeParse({ language: code, extractedText: "Page" }).success, allowed);
    assert.equal(topicInput.safeParse({ language: code, topic: "Sunlight" }).success, allowed);
    if (allowed) assert.ok(names[code] && nativeNames[code]);
  }
  assert.ok(hasBulbul("od-IN"));
  assert.ok(!hasBulbul("ur-IN"));
});

test("recognise additional scripts without mapping all Indian text to Hindi", () => {
  assert.equal(speechLanguage("অসমৰ নদী"), "as-IN");
  assert.equal(speechLanguage("নদী"), "bn-IN");
  assert.equal(speechLanguage("ગુજરાતીમાં સમજાવો"), "gu-IN");
  assert.equal(speechLanguage("ਇਹ ਕੀ ਹੈ"), "pa-IN");
  for (const code of ["gu-IN", "kn-IN", "ml-IN", "od-IN", "pa-IN", "as-IN", "ur-IN", "mni-IN", "sat-IN"] as const) {
    assert.equal(speechLanguage(nativeNames[code]), code);
  }
});

test("device fallback only allows a matching local voice", () => {
  const voices = [{ lang: "ur-IN", localService: false }, { lang: "en-IN", localService: true }];
  assert.equal(localVoice(voices, "ur-IN"), undefined);
  const local = { lang: "ur_PK", localService: true };
  assert.equal(localVoice([...voices, local], "ur-IN"), local);
});

test("confirmed Nepali speech keeps its original and supplies a translation for the tutor", async (t) => {
  const before = process.env;
  process.env = { ...before, SARVAM_API_KEY: "offline", MOCK_AI: "false" };
  t.after(() => { process.env = before; });
  const question = "सूर्यले के दिन्छ?";
  const hint = "What does the sun give us?";
  const calls = t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (url.endsWith("/translate")) {
      assert.equal(body.source_language_code, "ne-IN");
      assert.equal(body.target_language_code, "en-IN");
      assert.equal(body.input, question);
      return Response.json({ translated_text: hint });
    }
    assert.ok(body.messages[1].content.includes(question));
    assert.ok(body.messages[1].content.includes(hint));
    return streamed("Light and heat.");
  });
  const result = await askTutor({ question, spoken: "ne-IN", language: "en-IN" });
  assert.equal(result.answer, "Light and heat.");
  assert.equal(calls.mock.callCount(), 2);
});

test("Saaras receives all explicit language codes or unknown for automatic detection", async (t) => {
  const before = process.env;
  process.env = { ...before, SARVAM_API_KEY: "offline" };
  t.after(() => { process.env = before; });
  const sent: FormDataEntryValue[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = init.body as FormData;
    sent.push(...body.getAll("language_code"));
    return Response.json({ transcript: "sample", language_code: "od-IN" });
  });
  const file = new File(["sample"], "test.wav", { type: "audio/wav" });
  for (const code of languages) assert.equal((await transcribe(file, "wav", code)).language, code);
  assert.equal((await transcribe(file, "wav")).language, "od-IN");
  assert.deepEqual(sent, [...languages, "unknown"]);
});

test("all translation targets use a supported model and Bulbul receives only its 11 languages", async (t) => {
  const before = process.env;
  process.env = { ...before, SARVAM_API_KEY: "offline" };
  t.after(() => { process.env = before; });
  const audio = Buffer.from("RIFF0000WAVE").toString("base64");
  const heard: string[] = [];
  const translated: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (url.endsWith("/text-to-speech")) {
      heard.push(body.language_code);
      return Response.json({ audios: [audio] });
    }
    translated.push(body.target_language_code);
    assert.equal(body.model, hasBulbul(body.target_language_code) ? "mayura:v1" : "sarvam-translate:v1");
    assert.notEqual(body.source_language_code, "auto");
    return Response.json({ translated_text: "sample" });
  });
  for (const language of languages) {
    await translate({ text: "sample", language, source: language === "en-IN" ? "hi-IN" : "en-IN" });
    if (hasBulbul(language)) await readAloud("sample", language);
  }
  assert.deepEqual(translated, languages);
  assert.deepEqual(heard, bulbulLanguages);
});

test("an unsupported direct reply uses translation and preserves the original if translation fails", async (t) => {
  const before = process.env;
  process.env = { ...before, SARVAM_API_KEY: "offline", MOCK_AI: "false" };
  t.after(() => { process.env = before; });
  let fail = false;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    if (url.endsWith("/translate")) {
      assert.equal(body.source_language_code, "en-IN");
      assert.equal(body.target_language_code, "ur-IN");
      return fail ? new Response(null, { status: 503 }) : Response.json({ translated_text: "روشنی" });
    }
    return streamed("Light");
  });
  const input = { question: "What does the sun give?", learner: { answerLanguage: "ur-IN" } } as const;
  const result = await askTutor(input);
  assert.equal(result.answer, "Light");
  assert.deepEqual(result.locale, { kind: "translated", language: "ur-IN", text: "روشنی" });
  fail = true;
  const fallback = await askTutor(input);
  assert.equal(fallback.answer, "Light");
  assert.equal(fallback.locale?.kind, "unavailable");
  assert.equal((await localizeAnswer("a".repeat(2001), "ur-IN"))?.kind, "unavailable");
});
