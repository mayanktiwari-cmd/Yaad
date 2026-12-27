import test from "node:test";
import assert from "node:assert/strict";
import { speechLanguage } from "../lib/languages";
import { translationInput } from "../lib/sarvam/translate";

test("Translation bounds and target allowlist", () => {
  const valid = { language: "ta-IN", text: "A passage" };
  assert.ok(translationInput.safeParse(valid).success);
  for (const change of [{ language: "unknown" }, { text: " " }, { text: "x".repeat(1001) }]) {
    assert.equal(translationInput.safeParse({ ...valid, ...change }).success, false);
  }
});
test("Bulbul selects a matching script for source text", () => {
  assert.deepEqual(["বাংলা", "தமிழ்", "తెలుగు", "हिन्दी", "English"].map(speechLanguage),
    ["bn-IN", "ta-IN", "te-IN", "hi-IN", "en-IN"]);
});
