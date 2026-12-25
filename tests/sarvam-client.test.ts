import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { callSarvamJson, SarvamError, type SarvamLogEntry } from "../lib/sarvam/client";

const sampleSchema = z.object({ ok: z.boolean() });
const noopSleep = async () => {};

test("retries on 429 and 500 up to 2 times then succeeds", async () => {
  let calls = 0;
  const logs: SarvamLogEntry[] = [];
  const statuses = [429, 500, 200];
  const fakeFetch: typeof fetch = async () => {
    const status = statuses[calls++];
    return new Response(JSON.stringify({ ok: true }), { status });
  };

  const result = await callSarvamJson({
    model: "test-model",
    url: "https://example.com/api",
    makeInit: () => ({ method: "GET" }),
    schema: sampleSchema,
    fetchImpl: fakeFetch,
    sleepImpl: noopSleep,
    logger: (entry) => logs.push(entry),
  });

  assert.deepEqual(result, { ok: true });
  assert.equal(calls, 3);
  assert.deepEqual(
    logs.map((l) => l.status),
    [429, 500, 200],
  );
});

test("does not retry on 401 client errors", async () => {
  let calls = 0;
  const fakeFetch: typeof fetch = async () => {
    calls += 1;
    return new Response("unauthorized", { status: 401 });
  };

  await assert.rejects(
    () =>
      callSarvamJson({
        model: "test-model",
        url: "https://example.com/api",
        makeInit: () => ({ method: "GET" }),
        schema: sampleSchema,
        fetchImpl: fakeFetch,
        sleepImpl: noopSleep,
        logger: () => {},
      }),
    (err: unknown) => err instanceof SarvamError && err.status === 401,
  );
  assert.equal(calls, 1);
});

test("retries once on invalid schema then fails honestly", async () => {
  let calls = 0;
  const logs: SarvamLogEntry[] = [];
  const fakeFetch: typeof fetch = async () => {
    calls += 1;
    return new Response(JSON.stringify({ wrong: "shape" }), { status: 200 });
  };

  await assert.rejects(
    () =>
      callSarvamJson({
        model: "test-model",
        url: "https://example.com/api",
        makeInit: () => ({ method: "GET" }),
        schema: sampleSchema,
        fetchImpl: fakeFetch,
        sleepImpl: noopSleep,
        logger: (entry) => logs.push(entry),
      }),
    (err: unknown) => err instanceof SarvamError && err.status === 502,
  );
  assert.equal(calls, 2);
  assert.deepEqual(
    logs.map((l) => l.status),
    ["invalid_schema", "invalid_schema"],
  );
});

test("does not log secrets or page text", async () => {
  const logs: SarvamLogEntry[] = [];
  const fakeFetch: typeof fetch = async () =>
    new Response(JSON.stringify({ ok: true, usage: { input_tokens: 12, output_tokens: 0 } }), {
      status: 200,
    });

  await callSarvamJson({
    model: "test-model",
    url: "https://example.com/api",
    makeInit: () => ({
      method: "POST",
      headers: { "api-subscription-key": "TOP_SECRET_KEY" },
      body: "SECRET_PAGE_TEXT",
    }),
    schema: sampleSchema,
    fetchImpl: fakeFetch,
    sleepImpl: noopSleep,
    logger: (entry) => logs.push(entry),
  });

  const serialized = JSON.stringify(logs);
  assert.equal(serialized.includes("TOP_SECRET_KEY"), false);
  assert.equal(serialized.includes("SECRET_PAGE_TEXT"), false);
  assert.equal(logs[0]?.inputTokens, 12);
  assert.equal(logs[0]?.outputTokens, 0);
});
