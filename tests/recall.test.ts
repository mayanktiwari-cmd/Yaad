import assert from "node:assert/strict";
import { test } from "node:test";
import { recallCue, suggestedResult } from "../lib/recall";
import { gradeRecallAnswer } from "../lib/sarvam/grade";
import { deriveMaterialTitle } from "../lib/materials";
import { offline } from "./sarvam-mock";

test("a review title cut from the answer shows only its opening words", () => {
  for (const body of [
    "Testing yourself feels harder than passive reading, yet that effort strengthens the memory trace.",
    "सूरज की गर्मी से झील और समुद्र का पानी भाप बनकर ऊपर उठता है और बादल बनाता है।",
  ]) {
    const cue = recallCue(deriveMaterialTitle(body), body);
    assert.ok(cue.endsWith("…"));
    assert.ok(cue.split(" ").length <= 4);
    assert.ok(body.startsWith(cue.slice(0, -2)));
  }
  assert.equal(recallCue("Why testing beats rereading", "Pulling an idea out of memory helps."), "Why testing beats rereading");
  assert.equal(recallCue("Evaporation", "Evaporation turns water to vapour."), "Evaporation");
});

test("Prism only suggests a review result when it is sure", () => {
  assert.deepEqual([3, 2, 1, 0].map((score) => suggestedResult({ score, isNotSure: false })), ["strong", "partly", "wrong", "wrong"]);
  assert.equal(suggestedResult({ score: 3, isNotSure: true }), null);
});

test("one grading request returns the score and names each missed key point", async (t) => {
  offline(t);
  const points = ["Heat turns water into vapour.", "Vapour cools into clouds.", "Drops fall as rain."];
  const calls = t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    assert.deepEqual(Object.keys(body.questions), ["grade", "point_0", "point_1", "point_2"]);
    assert.ok(body.state.includes(points[2]));
    return Response.json({ answers: {
      grade: { type: "score", score: 2, confidence: 0.8, probabilities: { "0": 0.05, "1": 0.1, "2": 0.8, "3": 0.05 } },
      point_0: { type: "noul", noul: 0.95 }, point_1: { type: "noul", noul: 0.5 }, point_2: { type: "noul", noul: 0.04 },
    } });
  });
  const input = { sourceQuote: "Rain", referenceAnswer: points.join(" "), keyPoints: points };
  const grade = await gradeRecallAnswer({ ...input, userAnswer: "Heat makes vapour." });
  assert.equal(grade.score, 2);
  assert.deepEqual(grade.points.map(({ result }) => result), ["covered", "uncertain", "missed"]);
  const empty = await gradeRecallAnswer({ ...input, userAnswer: " " });
  assert.ok(empty.points.every(({ result }) => result === "missed"));
  assert.equal(calls.mock.callCount(), 1);
});
