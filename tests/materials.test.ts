import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createMaterialSchema,
  deriveMaterialTitle,
  isUuid,
} from "../lib/materials";

test("derives short title from first non-empty line", () => {
  assert.equal(deriveMaterialTitle("\n  Active recall basics\nMore text"), "Active recall basics");
  const long = "A".repeat(80);
  const derived = deriveMaterialTitle(long);
  assert.equal(derived.length, 60);
  assert.equal(derived.endsWith("..."), true);
});

test("validates create material payload", () => {
  const ok = createMaterialSchema.safeParse({
    extractedText: "Sample page content.",
    language: "hi-IN",
    sourceType: "image",
  });
  assert.equal(ok.success, true);

  const empty = createMaterialSchema.safeParse({ extractedText: "   " });
  assert.equal(empty.success, false);
});

test("checks UUID format safely", () => {
  assert.equal(isUuid("550e8400-e29b-41d4-a716-446655440000"), true);
  assert.equal(isUuid("not-a-uuid"), false);
});

test("long readable headlines end on a full word", () => {
  const text = "A simple guide to learning about memory and recalling information at school";
  const shortened = deriveMaterialTitle(text);
  assert.ok(shortened.length <= 60);
  assert.ok(text.startsWith(shortened.slice(0, -3) + " "));
});
