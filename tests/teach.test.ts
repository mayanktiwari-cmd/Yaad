import { generateConcepts } from "../lib/sarvam/teach";
import assert from "node:assert/strict";
import { test } from "node:test";
import { verifiedIdeas, coverage, learnerText } from "../lib/teach";

test("only unique verbatim evidence survives, including OCR line wraps", () => {
  const item = { title: "A", idea: "Recall", quote: "Read the text." };
  const results = verifiedIdeas("Read the\ntext.", [item, item, { ...item, quote: "Read a book." }]);
  assert.deepEqual(results, [item]);
});
test("ambiguous judgements never count as missed or mastered", () => {
  assert.deepEqual([0.05, 0.42, 0.6, 0.92].map(coverage), ["missed","uncertain","uncertain","covered"]);
});

test("short readings check every distinct source sentence without a selection model", async () => {
  const facts = ["Sunlight warms the lake water.", "Vapour cools and forms droplets.", "Water returns to earth as rain."];
  const points = await generateConcepts([...facts, facts[0]].join("\n"));
  assert.deepEqual(points.map((p) => p.quote), facts);
  assert.ok(points.every((p) => p.idea === p.quote));
});

test("follow-up grading only includes learner contributions in order", () => {
  const rounds = [{ answer: " First ", question: "Hidden tutor hint" }];
  assert.equal(learnerText(rounds, " Second "), "First\nSecond");
});
