import assert from "node:assert/strict";
import { test } from "node:test";
import { createSpeechQueue } from "../lib/speech-queue";

test("the next section is fetched once, used once and asked for again if it failed", async (t) => {
  const asked: string[] = [];
  let fail = false;
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    init.signal?.throwIfAborted();
    const { text } = JSON.parse(String(init.body)) as { text: string };
    asked.push(text);
    if (fail) { fail = false; return Response.json({ error: "Busy" }, { status: 502 }); }
    return Response.json({ audio: "audio-" + text });
  });
  const queue = createSpeechQueue();
  const { signal } = new AbortController();
  queue.prepare("two", "en-IN");
  queue.prepare("two", "en-IN");
  assert.equal(await queue.take("two", "en-IN", signal), "audio-two");
  assert.deepEqual(asked, ["two"]);
  assert.equal(await queue.take("two", "hi-IN", signal), "audio-two");
  fail = true;
  queue.prepare("three", "en-IN");
  assert.equal(await queue.take("three", "en-IN", signal), "audio-three");
  assert.deepEqual(asked, ["two", "two", "three", "three"]);
});
