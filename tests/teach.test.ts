import assert from "node:assert/strict";
import { test } from "node:test";
import { verifiedIdeas, coverage } from "../lib/teach";

test("only unique verbatim evidence survives, including OCR line wraps", () => {
  const item = { title: "A", idea: "Recall", quote: "Read the text." };
  const results = verifiedIdeas("Read the\ntext.", [item, item, { ...item, quote: "Read a book." }]);
  assert.deepEqual(results, [item]);
});
test("ambiguous judgements never count as missed or mastered", () => {
  assert.deepEqual([0.05, 0.42, 0.6, 0.92].map(coverage), ["missed","uncertain","uncertain","covered"]);
});
