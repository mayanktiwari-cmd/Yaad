import assert from "node:assert/strict";
import test from "node:test";
import { readSources, citedSteps, topicInput } from "../lib/search";
import { searchWeb } from "../lib/tavily";

test("search accepts distinct HTTPS links only and drops fabricated references", () => {
  const urls = ["javascript:alert(0)", "https://127.0.0.1/", "https://user@foo.org/", "data:text/plain,hello",
    "https://example.org/one", "https://example.org/one#two", "https://example.org/two"];
  const sources = readSources({ results: urls.map((url) => ({ url, title: "Result", content: "Some evidence. ".repeat(4) })) });
  assert.deepEqual(sources.map((s) => s.url), [urls[4], urls[6]]);
  const valid = { text: "A cited point with evidence.", source: 2 };
  assert.deepEqual(citedSteps({ sources, steps: [valid, { text: "Step 1: ...", source: 1 }, { ...valid, source: 0 }, { ...valid, source: 9 },
    { text: "https://invented.org", source: 1 }] }), [valid]);
  assert.ok(!topicInput.safeParse({ topic: "test", document: "private" }).success);
});

test("Basic search sends only the topic and fixed search options", async (t) => {
  t.mock.method(globalThis, "fetch", async (url: string, init: { body: string }) => {
    assert.equal(url, "https://api.tavily.com/search");
    const body = JSON.parse(init.body);
    assert.equal(body.query, "water cycle");
    assert.equal(body.search_depth, "basic");
    assert.equal(body.auto_parameters, false);
    return Response.json({ results: [] });
  });
  assert.deepEqual(await searchWeb("water cycle", "fake"), []);
});
