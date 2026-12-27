import assert from "node:assert/strict";
import test from "node:test";
import { candidateFacts, readSources, selectedFacts, topicInput } from "../lib/search";
import { searchWeb } from "../lib/tavily";

test("search accepts distinct public HTTPS links only", () => {
  const urls = ["javascript:alert(0)", "https://127.0.0.1/", "https://user@foo.org/", "data:text/plain,hello",
    "https://example.org/one", "https://example.org/one#two", "https://example.org/two"];
  const sources = readSources({ results: urls.map((url) => ({ url, title: "Result", content: "Some evidence. ".repeat(4) })) });
  assert.deepEqual(sources.map((s) => s.url), [urls[4], urls[6]]);
  assert.ok(!topicInput.safeParse({ topic: "test", document: "private" }).success);
});

test("web facts require a short verbatim match in the specified result and use only its link", () => {
  const quote = "Carbon forms in stars.";
  const sources = readSources({ results: [
    { title: "Carbon", url: "https://example.org/one", content: "# Carbon\n" + quote + " Other details stay out of the answer." },
    { title: "Unrelated", url: "https://example.org/two", content: "## What is carbonation? " + "long transcript ".repeat(25) + ". Partial text" },
  ] });
  const candidates = candidateFacts(sources);
  assert.deepEqual(candidates.map((f) => f.text), [quote, "Other details stay out of the answer."]);
  const invalid = [null, 0, 9, -1, 1.25, "1", { text: quote, url: "https://invented.org/" }];
  assert.deepEqual(selectedFacts(candidates, invalid), { reason: "no_match" });
  assert.deepEqual(selectedFacts(candidates, [...invalid, 1, 1]), {
    facts: [{ text: quote, url: sources[0].url }],
  });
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
