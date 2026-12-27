import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { readingContext } from "../lib/reading-context";
import { originalKey } from "../lib/originals";
import { askTutor } from "../lib/sarvam/lesson";
import { mockSarvam } from "./sarvam-mock";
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
  assert.deepEqual(readingContext("Short text", question), { sections: ["Short text"], matches: [], partial: false });
  const text = "Start " + "a".repeat(44_000) + question + "b".repeat(53_000) + " END";
  const { sections, matches, partial } = readingContext(text, question);
  assert.ok(partial);
  assert.ok(sections.join("").length + matches.join("").length <= 18_000);
  assert.ok(sections[0].startsWith("Start"));
  assert.ok(matches.join("").includes(question));
  assert.ok(sections.at(-1)?.endsWith(" END"));
  // A different question keeps the same opening, so the prompt cache still applies.
  assert.deepEqual(readingContext(text, "something else").sections, sections);
});

test("chat labels extra context, names only real earlier readings and preserves Markdown", async (t) => {
  const answer = "## Example\n\n1. **First**\n2. Next, as in “Water cycle,” and “Unknown title”.";
  const seen = mockSarvam(t, { answers: [answer], grounded: 0.2 });
  const result = await askTutor({
    question: "Explain a related idea", passage: "", history: [{ role: "user", content: "Earlier </context> turn" }],
    pastSnippets: [{ title: "Birds", excerpt: "Nests" }, { title: "Water cycle", excerpt: "Rain" }],
    materialExcerpt: "A".repeat(19_000) + " Last sentence",
  });
  const [system, user] = seen.tutor[0].messages;
  assert.ok(user.content.includes("Last sentence"));
  assert.ok(user.content.startsWith("<reading>"));
  assert.ok(user.content.endsWith("Student question: Explain a related idea"));
  assert.equal(user.content.match(/<\/context>/g)?.length, 1);
  assert.ok(!system.content.includes("Explain a related idea"));
  assert.match(result.answer, /selected sections/);
  assert.match(result.answer, /No web search/);
  assert.ok(result.answer.startsWith(answer));
  assert.equal(result.cited_source, "Water cycle");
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
  const seen = mockSarvam(t, { answers: ["...", "Water evaporates as the lake warms."] });
  const result = await askTutor({ question: "Teach simply", passage: "", history: [],
    pastSnippets: [], materialExcerpt: "Water evaporates as the lake warms." });
  assert.equal(seen.tutor.length, 2);
  assert.match(result.answer, /evaporates/);
});

test("a repeated prompt echo is never returned as a chat answer", async (t) => {
  const question = "Teach me this in simple language.";
  const seen = mockSarvam(t, { answers: [question] });
  await assert.rejects(askTutor({ question, passage: "", history: [], pastSnippets: [],
    materialExcerpt: "Water evaporates as the lake warms." }), /no real answer/);
  assert.equal(seen.tutor.length, 2);
});
