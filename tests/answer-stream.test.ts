import { stream105b } from "../lib/sarvam/stream";
import assert from "node:assert/strict";
import { test } from "node:test";
import { answerResponse, type Progress } from "../lib/answer-stream";
import { streamRequest } from "../lib/note-request";
import { eventData } from "../lib/sse";

const session = { visitorId: "a", setCookieHeader: "yaad_vid=test" };

test("the browser sees each piece before the saved answer", async (t) => {
  const response = answerResponse(session, async (live) => {
    live.onText?.("Hello ");
    live.onText?.("दुनिया");
    live.onWritten?.();
    return { saved: true };
  }, () => ({ error: "unused" }));
  assert.match(response.headers.get("cache-control") ?? "", /no-store, no-transform/);
  assert.equal(response.headers.get("set-cookie"), session.setCookieHeader);
  t.mock.method(globalThis, "fetch", async () => response);
  const events: Progress[] = [];
  const result = await streamRequest("/api/learn", "Fallback", {}, (event) => events.push(event));
  assert.deepEqual(events, [{ type: "text", text: "Hello " }, { type: "text", text: "दुनिया" }, { type: "checking" }]);
  assert.deepEqual(result, { saved: true });
});

test("failures before and during writing both reach the student as readable text", async (t) => {
  const failing = () => answerResponse(session, async () => { throw new Error("secret detail"); }, () => ({ error: "Try again.", code: "busy" }));
  t.mock.method(globalThis, "fetch", async () => failing());
  await assert.rejects(streamRequest("/x", "Fallback", {}, () => {}), /Sarvam is busy/);
  t.mock.method(globalThis, "fetch", async () => Response.json({ error: "Daily limit reached." }, { status: 429 }));
  await assert.rejects(streamRequest("/x", "Fallback", {}, () => {}), /Daily limit/);
  t.mock.method(globalThis, "fetch", async () => new Response("<html>", { status: 502 }));
  await assert.rejects(streamRequest("/x", "Fallback", {}, () => {}), /Fallback/);
  t.mock.method(globalThis, "fetch", async () => new Response("data: {\"type\":\"checking\"}\n\n", { headers: { "content-type": "text/event-stream" } }));
  await assert.rejects(streamRequest("/x", "Fallback", {}, () => {}), /Fallback/);
});

test("leaving the page stops the work", async () => {
  let signal: AbortSignal | undefined;
  const response = answerResponse(session, (live) => {
    signal = live.signal;
    live.onText?.("Hi");
    return new Promise(() => {});
  }, () => ({ error: "unused" }));
  const reader = response.body!.getReader();
  await reader.read();
  await reader.cancel();
  assert.equal(signal?.aborted, true);
});

test("event data survives characters and lines split across reads", async () => {
  const bytes = new TextEncoder().encode("data: नमस्ते\r\n\r\n: comment\ndata: end");
  const body = new ReadableStream<Uint8Array>({ start(c) { for (const b of bytes) c.enqueue(Uint8Array.of(b)); c.close(); } });
  const seen: string[] = [];
  for await (const data of eventData(body)) seen.push(data);
  assert.deepEqual(seen, ["नमस्ते", "end"]);
});

test("reading streams use opaque affinity and tolerate a final usage-only event", async t => {
  const affinity = crypto.randomUUID();
  const previous = process.env.SARVAM_API_KEY;
  process.env.SARVAM_API_KEY = "test";
  t.after(() => {
    if (previous === undefined) delete process.env.SARVAM_API_KEY;
    else process.env.SARVAM_API_KEY = previous;
  });
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    assert.equal(new Headers(init.headers).get("x-session-affinity"), affinity);
    assert.ok(JSON.parse(String(init.body)).stream_options.include_usage);
    const frames = [
      { choices: [{ delta: { content: "OK" }, finish_reason: "stop" }] },
      { choices: [], usage: { prompt_tokens_details: { cached_tokens: 32 } } },
    ];
    return new Response(frames.map(data => "data: " + JSON.stringify(data) + "\n\n").join("") + "data: [DONE]\n\n");
  });
  const result = await stream105b({ system: "Tutor", user: "Hello", affinity, maxTokens: 20,
    signal: AbortSignal.timeout(1000), onText: text => assert.equal(text, "OK") });
  assert.equal(result, "OK");
});
