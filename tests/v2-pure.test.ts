import assert from "node:assert/strict";
import { test } from "node:test";
import {
  classifyIdeaHealth,
  initialDueAt,
  isDueNow,
  nextReviewSchedule,
} from "../lib/revision";
import { quoteExistsInText } from "../lib/quote-check";
import { buildArxivApiUrl, parseArxivAtomXml, parseArxivId } from "../lib/arxiv";
import { parseSafeMarkdown } from "../lib/markdown-safe";
import { computeProfileStats } from "../lib/profile-stats";

test("revision schedule follows 2 -> 3 -> 7 -> 14 -> 30 rule", () => {
  const now = new Date("2026-12-26T00:00:00Z");
  assert.equal(initialDueAt(now).toISOString(), "2026-12-28T00:00:00.000Z");
  assert.equal(nextReviewSchedule(2, "strong", now).intervalDays, 3);
  assert.equal(nextReviewSchedule(3, "strong", now).intervalDays, 7);
  assert.equal(nextReviewSchedule(7, "strong", now).intervalDays, 14);
  assert.equal(nextReviewSchedule(14, "strong", now).intervalDays, 30);
  assert.equal(nextReviewSchedule(30, "strong", now).intervalDays, 30);
  assert.equal(nextReviewSchedule(7, "partly", now).intervalDays, 7);
  assert.equal(nextReviewSchedule(14, "wrong", now).intervalDays, 2);
  assert.equal(isDueNow("2026-12-25T00:00:00Z", now), true);
  assert.equal(isDueNow("2026-12-27T00:00:00Z", now), false);
  assert.equal(classifyIdeaHealth(14, "strong"), "strong");
  assert.equal(classifyIdeaHealth(3, "partly"), "shaky");
  assert.equal(classifyIdeaHealth(2, "wrong"), "forgotten");
});

test("quote check normalizes punctuation and Devanagari danda", () => {
  const text = "Active recall means testing yourself — instead of rereading! सक्रिय स्मरण जरूरी है।";
  assert.equal(quoteExistsInText("testing yourself instead of rereading", text), true);
  assert.equal(quoteExistsInText("सक्रिय स्मरण जरूरी है", text), true);
  assert.equal(quoteExistsInText("quantum entanglement proves nothing", text), false);
});

test("arXiv parser extracts safe IDs and builds export URL", () => {
  assert.equal(parseArxivId("1706.03762"), "1706.03762");
  assert.equal(parseArxivId("https://arxiv.org/abs/1706.03762v5"), "1706.03762v5");
  assert.equal(parseArxivId("https://evil.example.com/1706.03762"), null);
  assert.equal(
    buildArxivApiUrl("1706.03762"),
    "https://export.arxiv.org/api/query?id_list=1706.03762",
  );
  const xml = `<feed><entry><title> Attention Is\nAll You Need </title><summary>We propose a Transformer.</summary></entry></feed>`;
  assert.deepEqual(parseArxivAtomXml(xml, "1706.03762"), {
    arxivId: "1706.03762",
    title: "Attention Is All You Need",
    abstract: "We propose a Transformer.",
  });
});

test("safe Markdown parser emits structured blocks without raw HTML", () => {
  const blocks = parseSafeMarkdown("# Title\n## Sub\n- One\n- Two\n<b>Hi</b>");
  assert.deepEqual(blocks, [
    { kind: "h1", text: "Title" },
    { kind: "h2", text: "Sub" },
    { kind: "ul", items: ["One", "Two"] },
    { kind: "p", text: "<b>Hi</b>" },
  ]);
});

test("profile stats aggregates 7-day buckets, health, and 3 weakest", () => {
  const now = new Date("2026-12-26T12:00:00Z");
  const stats = computeProfileStats({
    materialDates: ["2026-12-26T08:00:00Z", "2026-12-26T09:00:00Z"],
    noteDates: ["2026-12-25T10:00:00Z"],
    reviews: [
      { noteId: "n1", ideaId: "i1", ideaTitle: "Strong idea", intervalDays: 14, dueAt: "2027-01-05T00:00:00Z", lastResult: "strong", reviewCount: 3 },
      { noteId: "n2", ideaId: "i2", ideaTitle: "Wrong idea", intervalDays: 2, dueAt: "2026-12-25T00:00:00Z", lastResult: "wrong", reviewCount: 1 },
    ],
    now,
  });
  assert.equal(stats.pagesByDay[6]?.count, 2);
  assert.equal(stats.notesByDay[5]?.count, 1);
  assert.equal(stats.health.strong, 1);
  assert.equal(stats.health.forgotten, 1);
  assert.equal(stats.revisionsDone, 4);
  assert.equal(stats.revisionsDue, 1);
  assert.equal(stats.weakestIdeas[0]?.ideaId, "i2");
});
