import { test } from "node:test";
import assert from "node:assert/strict";
import { dictateNote } from "../lib/sarvam/dictate";
import { MAX_SPEECH_CHARS, recordingType, speechParts } from "../lib/speech";
import { offline } from "./sarvam-mock";

test("speaker reads the full source in bounded pieces across sentences and scripts", () => {
  const text = ("सूरज पानी को गर्म करता है। Water evaporates. ".repeat(90) + "Conclusion.").trim();
  const chunks = speechParts(text);
  assert.ok(chunks.length > 1 && chunks.every((chunk) => chunk.length && chunk.length <= MAX_SPEECH_CHARS));
  assert.equal(chunks.join(" "), text);
  assert.deepEqual(speechParts("    "), []);
  const long = "x".repeat(799) + "🍂" + "y".repeat(1200);
  assert.equal(speechParts(long).join(""), long);
  assert.equal(speechParts(long)[0].length, 799);
});

test("speech uploads require a supported header matching the declared container", () => {
  const wave = Buffer.from("RIFF....WAVE");
  assert.equal(recordingType(wave, "audio/wav"), "wav");
  assert.equal(recordingType(wave, "audio/webm"), null);
  assert.equal(recordingType(Buffer.from("....ftypisom"), "audio/mp4"), "mp4");
  assert.equal(recordingType(Buffer.from("1a45dfa30000000000000000", "hex"), "audio/webm;codecs=opus"), "webm");
  assert.equal(recordingType(Buffer.from("<html>test</html>"), "audio/ogg"), null);
});

test("dictated notes send the page for spelling, keep the title separate and admit an untidied clip", async (t) => {
  offline(t);
  let sent = new FormData();
  let reply: object = { text: "- Water evaporates.", language_code: "en-IN", degraded: null, output: { text: "“Water cycle.”" } };
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.ok(url.endsWith("/v2/dictate"));
    sent = init.body as FormData;
    return Response.json(reply);
  });
  const file = new File(["sample"], "a.webm", { type: "audio/webm" });
  const note = await dictateNote(file, "webm", { kind: "notebook", page: "Water ".repeat(3000) });
  assert.deepEqual(note, { transcript: "- Water evaporates.", title: "Water cycle", language: "en-IN", tidied: true });
  assert.ok(JSON.parse(String(sent.get("context"))).reference.length <= 8000);
  assert.match(String(sent.get("style")), /own line/);
  assert.equal(sent.has("language_code"), false);

  reply = { text: "um water", language_code: null, degraded: "llm_timeout" };
  const raw = await dictateNote(file, "webm", { kind: "sticky", language: "hi-IN" });
  assert.deepEqual(raw, { transcript: "um water", title: undefined, language: "hi-IN", tidied: false });
  assert.equal(sent.has("context"), false);
});
