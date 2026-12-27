import assert from "node:assert/strict";
import { test } from "node:test";
import { comparison, flashcard } from "../lib/workspace";

test("comparison bounds the selection and rejects repeated IDs", () => {
  const ids = Array.from({ length: 4 }, () => crypto.randomUUID());
  assert.ok(comparison.safeParse(ids.slice(0,3)).success);
  for (const invalid of [ids, [ids[0]], [ids[0], ids[0].toUpperCase()]]) {
    assert.equal(comparison.safeParse(invalid).success, false);
  }
});

test("flashcards hide a term while preserving Indic marks", () => {
  assert.equal(flashcard("Water evaporates in heat."), "Water … in heat.");
  assert.equal(flashcard("ज्ञान है"), "… है");
  assert.equal(flashcard("word"), null);
  assert.equal(flashcard("A ".repeat(90)), null);
});
