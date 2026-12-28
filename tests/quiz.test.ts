import assert from "node:assert/strict";
import { test } from "node:test";
import { draftAiNote, generateGroundedQuiz } from "../lib/sarvam/chat";
import { offline } from "./sarvam-mock";

const text = "Heat turns water into vapour. Vapour cools into clouds. Drops fall as rain.";
const slot = (line: number, question = "Question " + line) =>
  `**QUESTION:** ${question}\nLINE: ${line}\nANSWER: Answer that\nwraps.\nPOINT: One fact: with a colon\nPOINT:\n`;
const quiz = (...slots: string[]) => slots.join("\n");

test("a quiz takes quotes from the page, drops blank or repeated slots, tries once more and lets Prism refuse a page", async (t) => {
  offline(t);
  t.mock.method(console, "error", () => undefined);
  const replies: string[] = [];
  let study = 0.95;
  let written = 0;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("/systemone")) return Response.json({ answers: { study: { type: "noul", noul: study } } });
    written += 1;
    return Response.json({ choices: [{ finish_reason: "stop", message: { content: replies.shift() } }] });
  });
  const good = quiz(slot(1), slot(2), slot(3));
  const empty = "I cannot help.";

  replies.push(good);
  const full = await generateGroundedQuiz(text);
  assert.deepEqual(full.questions.map((q) => q.source_quote), ["Heat turns water into vapour.", "Vapour cools into clouds.", "Drops fall as rain."]);
  assert.deepEqual(full.questions[0].key_points, ["One fact: with a colon"]);
  assert.equal(full.questions[0].reference_answer, "Answer that wraps.");
  assert.equal(written, 1);

  replies.push(quiz(slot(1), "QUESTION:\nLINE: 2\n", slot(9)), quiz(slot(1), slot(2), slot(3, "Question 1")));
  assert.equal((await generateGroundedQuiz(text)).questions.length, 2);
  assert.equal(written, 3);

  replies.push(empty, good);
  assert.equal((await generateGroundedQuiz(text)).questions.length, 3);

  study = 0.02;
  replies.push(good);
  assert.deepEqual(await generateGroundedQuiz("Buy milk, eggs and bread."), { refused: true, questions: [], promptVersion: full.promptVersion });
});

test("an AI note quotes the page itself and fails clearly without a real line", async (t) => {
  offline(t);
  let reply = "TITLE: वाष्पीकरण\nLINE: 1.\nNOTE: गर्मी से पानी भाप बनता है।\nयह ऊपर उठता है।";
  t.mock.method(globalThis, "fetch", async () => Response.json({ choices: [{ finish_reason: "stop", message: { content: reply } }] }));
  const note = await draftAiNote({ passage: text, chatSummary: "" });
  assert.deepEqual([note.title, note.source_quote, note.explanation],
    ["वाष्पीकरण", "Heat turns water into vapour.", "गर्मी से पानी भाप बनता है। यह ऊपर उठता है।"]);
  reply = "TITLE: A\nLINE: 12\nNOTE: B";
  await assert.rejects(draftAiNote({ passage: text, chatSummary: "" }), /Incomplete note/);
});
