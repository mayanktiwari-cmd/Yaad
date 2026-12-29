import assert from "node:assert/strict";
import { test } from "node:test";
import { bookPrefix, isShortPdf, bookTitle, pageText, resumePage } from "../lib/book";

test("a long book resumes above the cloud PDF limit and rejects invalid bookmarks", () => {
  assert.equal(resumePage("934", 1200), 934);
  for (const bad of [null, "0", "NaN", "2.5", "-3", "1201"]) assert.equal(resumePage(bad, 1200), 1);
  assert.equal(bookPrefix("guest12").startsWith(bookPrefix("guest1")), false);
});

test("a book page retains line breaks and a page-specific bounded title", () => {
  assert.equal(pageText([{ str: "Water", hasEOL: false }, { type: "endMarkedContent" },
    { str: "vapour", hasEOL: true }, { str: "cools.\0", hasEOL: false }]), "Water vapour\ncools.");
  assert.equal(bookTitle("Climate.PDF", 17), "Climate · Page 17");
  assert.ok(bookTitle("x".repeat(200), 2000).length <= 160);
});

test("continuous reading and whole-document study require both PDF limits", () => {
  const limit = 5 * 1024 * 1024;
  assert.equal(isShortPdf(limit, 10), true);
  assert.equal(isShortPdf(limit + 1, 1), false);
  assert.equal(isShortPdf(4096, 11), false);
  assert.equal(isShortPdf(0, 1), false);
  assert.equal(isShortPdf(1024, 0), false);
});
