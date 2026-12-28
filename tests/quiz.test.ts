import assert from "node:assert/strict";
import { test } from "node:test";
import { generateGroundedQuiz } from "../lib/sarvam/chat";
import { offline } from "./sarvam-mock";

const text = "Heat turns water into vapour. Vapour cools into clouds. Drops fall as rain.";
const slot = (line: number, question = "Question " + line) =>
  ({ question, reference_answer: "Answer", key_points: ["One fact", " "], line });
const blank = { question: "", reference_answer: "", key_points: [""], line: 0 };

test("a quiz takes quotes from the page, drops blank or repeated slots, tries once more and lets Prism refuse a page", async (t) => {
  offline(t);
  t.mock.method(console, "error", () => undefined);
  const replies: object[] = [];
  let study = 0.95;
  let written = 0;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("/systemone")) return Response.json({ answers: { study: { type: "noul", noul: study } } });
    written += 1;
    return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(replies.shift()) } }] });
  });
  const good = { first: slot(1), second: slot(2), third: slot(3) };
  const empty = { first: blank, second: blank, third: blank };

  replies.push(good);
  const full = await generateGroundedQuiz(text);
  assert.deepEqual(full.questions.map((q) => q.source_quote), ["Heat turns water into vapour.", "Vapour cools into clouds.", "Drops fall as rain."]);
  assert.deepEqual(full.questions[0].key_points, ["One fact"]);
  assert.equal(written, 1);

  replies.push({ first: slot(1), second: blank, third: slot(9) }, { first: slot(1), second: slot(2), third: slot(3, "Question 1") });
  assert.equal((await generateGroundedQuiz(text)).questions.length, 2);
  assert.equal(written, 3);

  replies.push(empty, good);
  assert.equal((await generateGroundedQuiz(text)).questions.length, 3);

  study = 0.02;
  replies.push(good);
  assert.deepEqual(await generateGroundedQuiz("Buy milk, eggs and bread."), { refused: true, questions: [], promptVersion: full.promptVersion });
});
