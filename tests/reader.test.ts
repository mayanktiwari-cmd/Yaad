import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { readingContext } from "../lib/reading-context";
import { originalKey } from "../lib/originals";
import { askSideChat } from "../lib/sarvam/chat";
import { clearTemporaryOriginal, saveReading, temporaryOriginal } from "../lib/open-reading";

test("original storage separates visitors and rejects path segments", () => {
  const owner = randomUUID();
  const material = randomUUID();
  assert.equal(originalKey(owner, material), `yaad/${owner}/${material}`);
  assert.notEqual(originalKey(owner, material), originalKey(randomUUID(), material));
  assert.throws(() => originalKey("../owner", material));
  assert.throws(() => originalKey(owner, "../other"));
});

test("full short text, relevant sections and conclusion of a long reading", () => {
  const question = "प्रकाश संश्लेषण";
  assert.deepEqual(readingContext("Short text", question), { sections: ["Short text"], partial: false });
  const text = "Start " + "a".repeat(44_000) + question + "b".repeat(53_000) + " END";
  const { sections, partial } = readingContext(text, question);
  assert.ok(partial);
  const joined = sections.join("");
  assert.ok(joined.length <= 18_000);
  assert.ok(joined.startsWith("Start"));
  assert.ok(joined.includes(question));
  assert.ok(joined.endsWith(" END"));
});

test("chat separates extra context, drops invented reading titles and preserves Markdown", async (t) => {
  const before = process.env;
  process.env = { ...before, MOCK_AI: "false", SARVAM_API_KEY: "offline-placeholder" };
  t.after(() => { process.env = before; });
  const answer = "## Example\n\n1. **First**\n2. Next";
  let sent = "";
  t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
    sent = String(init.body);
    const content = JSON.stringify({ answer, supported: false, cited_source: "Unknown title" });
    return Response.json({ choices: [{ message: { content } }] });
  });
  const result = await askSideChat({
    question: "Explain a related idea", passage: "", history: [], pastSnippets: [],
    materialExcerpt: "A".repeat(19_000) + " Last sentence",
  });
  assert.ok(sent.includes("Last sentence"));
  const format = JSON.parse(sent).response_format;
  assert.equal(format.type, "json_schema");
  assert.equal(format.json_schema.strict, true);
  assert.deepEqual(format.json_schema.schema.required, ["supported", "cited_source", "answer"]);
  assert.match(result.answer, /selected sections/);
  assert.match(result.answer, /No web search/);
  assert.ok(result.answer.endsWith(answer));
  assert.equal(result.cited_source, null);
});

test("a temporary original belongs to just one reading and clears on deletion", async (t) => {
  const id = randomUUID();
  const file = new Blob(["example"], { type: "image/jpeg" });
  const metadata = { sourceType: "image", language: "en-IN", extractedText: "Page", pageCount: 1 } as const;
  t.mock.method(globalThis, "fetch", async () => Response.json({ material: { id } }));
  await saveReading(file, metadata, new AbortController().signal);
  assert.ok(temporaryOriginal(id)?.startsWith("blob:"));
  assert.equal(temporaryOriginal(randomUUID()), undefined);
  clearTemporaryOriginal();
  assert.equal(temporaryOriginal(id), undefined);
});

test("a placeholder chat answer is rejected and retried once", async (t) => {
  const before = process.env;
  process.env = { ...before, MOCK_AI: "false", SARVAM_API_KEY: "offline-placeholder" };
  t.after(() => { process.env = before; });
  let attempts = 0;
  t.mock.method(globalThis, "fetch", async () => {
    const answer = attempts++ ? "Water evaporates as the lake warms." : "...";
    const content = JSON.stringify({ answer, supported: true, cited_source: null });
    return Response.json({ choices: [{ message: { content } }] });
  });
  const result = await askSideChat({ question: "Teach simply", passage: "", history: [],
    pastSnippets: [], materialExcerpt: "Water evaporates as the lake warms." });
  assert.equal(attempts, 2);
  assert.match(result.answer, /evaporates/);
});

test("a repeated prompt echo is never returned as a chat answer", async (t) => {
  const before = process.env;
  process.env = { ...before, MOCK_AI: "false", SARVAM_API_KEY: "offline-placeholder" };
  t.after(() => { process.env = before; });
  const question = "Teach me this in simple language.";
  const content = JSON.stringify({ answer: question, supported: true, cited_source: null });
  const calls = t.mock.method(globalThis, "fetch", async () => Response.json({ choices: [{ message: { content } }] }));
  await assert.rejects(askSideChat({ question, passage: "", history: [], pastSnippets: [],
    materialExcerpt: "Water evaporates as the lake warms." }), /required fields/);
  assert.equal(calls.mock.callCount(), 2);
});
