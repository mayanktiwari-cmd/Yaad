import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_SPEECH_CHARS, recordingType, speechParts } from "../lib/speech";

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
