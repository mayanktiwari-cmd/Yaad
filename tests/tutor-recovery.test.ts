import assert from "node:assert/strict";
import { test } from "node:test";
import { askTutor } from "../lib/sarvam/lesson";
import { SarvamError } from "../lib/sarvam/client";
import { studyFailure } from "../lib/sarvam/failure";
import { mockSarvam } from "./sarvam-mock";

const input = { question: "Explain briefly.", materialExcerpt: "Birds build nests from twigs." };

test("a complete Hindi reply streams once with hidden thinking switched off", async (t) => {
  const response = "पक्षी टहनियों से घोंसले बनाते हैं।";
  const seen = mockSarvam(t, { answers: [response] });
  const pieces: string[] = [];
  const result = await askTutor(input, { onText: (text) => pieces.push(text) });
  assert.equal(result.answer, response);
  assert.ok(pieces.length > 1);
  assert.equal(pieces.join(""), response);
  assert.equal(seen.tutor.length, 1);
  assert.equal(seen.tutor[0].stream, true);
  assert.equal(seen.tutor[0].reasoning_effort, "none");
});

test("an answer cut off at the limit is cleared and replaced by one shorter answer", async (t) => {
  const seen = mockSarvam(t, { answers: [["length", "The key idea is"], "**Birds** use twigs."] });
  let shown = "";
  const result = await askTutor(input, { onText: (text) => { shown += text; }, onReset: () => { shown = ""; } });
  assert.equal(result.answer, "**Birds** use twigs.");
  assert.equal(shown, "**Birds** use twigs.");
  assert.equal(seen.tutor.length, 2);
  // The retry only adds to the end, so Sarvam can reuse the whole first prompt.
  assert.ok(seen.tutor[1].messages[1].content.startsWith(seen.tutor[0].messages[1].content));
});

test("two cutoffs give a specific error and no partial answer", async (t) => {
  const seen = mockSarvam(t, { answers: [["length", "Cut"]] });
  await assert.rejects(askTutor(input), (err) => err instanceof SarvamError && studyFailure("chat", err).code === "truncated");
  assert.equal(seen.tutor.length, 2);
});

test("a filtered reply is never retried", async (t) => {
  const seen = mockSarvam(t, { answers: [["content_filter", ""]] });
  await assert.rejects(askTutor(input), (err) => err instanceof SarvamError && err.reason === "filtered");
  assert.equal(seen.tutor.length, 1);
});

test("a stopped answer is not retried or checked", async (t) => {
  const seen = mockSarvam(t, { answers: ["Birds use twigs."] });
  const stop = new AbortController();
  stop.abort();
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    init.signal?.throwIfAborted();
    throw new Error("Should have stopped");
  });
  await assert.rejects(askTutor(input, { signal: stop.signal }), (err) => err instanceof SarvamError && !err.retryable);
  assert.equal(seen.prism.length, 0);
});

test("Prism decides whether an answer goes beyond the reading and says when it could not check", async (t) => {
  for (const [grounded, label] of [[0.9, null], [0.1, "beyond your reading"], [null, "Not checked"]] as const) {
    t.mock.restoreAll();
    const seen = mockSarvam(t, { answers: ["Birds use twigs."], grounded });
    const { answer } = await askTutor(input);
    if (label) assert.match(answer, new RegExp(label));
    else assert.equal(answer, "Birds use twigs.");
    assert.ok(seen.prism[0].state?.includes("Birds build nests"));
  }
});
