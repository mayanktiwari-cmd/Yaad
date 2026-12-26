import { test } from "node:test";
import assert from "node:assert/strict";
import { appendSection, addToNotebook } from "../lib/notebooks";
import { parseSafeMarkdown } from "../lib/markdown-safe";

test("append keeps earlier notebook content and creates a titled section", () => {
  const old = "# First chapter\n- A\n- B";
  const combined = appendSection(old, { title: "New\nidea", header: "Reading", body: "Hello", footer: "End" });
  assert.equal(combined, old + "\n\n## New idea\n\nReading\n\nHello\n\nEnd");
  assert.deepEqual(parseSafeMarkdown(combined)[2], { kind: "h2", text: "New idea" });
});

test("a full notebook rejects the whole addition instead of truncating either part", () => {
  const entry = { title: "A", body: "B" };
  const start = "x".repeat(19991);
  assert.equal(appendSection(start, entry)?.length, 20000);
  assert.equal(appendSection(start + "x", entry), null);
});

test("an append sends only new content and the selected version, preserving a conflict", async (t) => {
  const target = { id: crypto.randomUUID(), title: "Old title", updatedAt: "2026-12-26T11:22:33.123456Z" };
  const section = { title: "New section", body: "New paragraph" };
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(url, "/api/notes/" + target.id);
    assert.equal(init.method, "PATCH");
    assert.deepEqual(JSON.parse(String(init.body)), { append: section, updatedAt: target.updatedAt });
    return Response.json({ error: "Changed in another tab." }, { status: 409 });
  });
  await assert.rejects(addToNotebook(target, section), /Changed in another tab/);
});
