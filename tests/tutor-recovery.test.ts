import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { askTutor } from "../lib/sarvam/lesson";
import { SarvamError } from "../lib/sarvam/client";
import { studyFailure } from "../lib/sarvam/failure";

const input = { question: "Explain briefly.", materialExcerpt: "Birds build nests from twigs." };

function responses(t: TestContext, ...values: [string, string][]) {
  const before = process.env;
  process.env = { ...before, MOCK_AI: "false", SARVAM_API_KEY: "test-placeholder" };
  t.after(() => { process.env = before; });
  const formats: unknown[] = [];
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    const [finish_reason, content] = values[formats.length];
    formats.push(body.response_format?.type);
    return Response.json({ choices: [{ finish_reason, message: { content } }] });
  });
  return formats;
}

test("a complete plain Hindi chat reply needs no second request", async (t) => {
  const response = "पक्षी टहनियों से घोंसले बनाते हैं।";
  const calls = responses(t, ["stop", response]);
  const result = await askTutor(input);
  assert.ok(result.answer.startsWith(response));
  assert.equal(result.cited_source, null);
  assert.deepEqual(calls, ["json_schema"]);
});

test("even valid JSON at the output limit is retried once as a shorter Markdown answer", async (t) => {
  const calls = responses(t, ["length", '{"answer":"The key idea is"}'], ["stop", "**Birds** use twigs."]);
  const result = await askTutor(input);
  assert.ok(result.answer.startsWith("**Birds** use twigs."));
  assert.deepEqual(calls, ["json_schema", undefined]);
});

test("incomplete JSON followed by another cutoff gives a specific error and no partial answer", async (t) => {
  const calls = responses(t, ["stop", '{"answer":"Cut'], ["length", "Cut"]);
  await assert.rejects(askTutor(input), (err) => err instanceof SarvamError && studyFailure("chat", err).code === "truncated");
  assert.equal(calls.length, 2);
});

test("a filtered reply is never retried", async (t) => {
  const calls = responses(t, ["content_filter", ""]);
  await assert.rejects(askTutor(input), (err) => err instanceof SarvamError && err.reason === "filtered");
  assert.equal(calls.length, 1);
});
