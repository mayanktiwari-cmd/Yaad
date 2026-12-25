import assert from "node:assert/strict";
import { test } from "node:test";
import {
  countNonWhitespace,
  extractTextFromResults,
  isSupportedLanguage,
  isValidJobId,
  MIN_READABLE_CHARS,
} from "../lib/sarvam/doc-ai";

test("sorts pages and blocks by reading_order", () => {
  const extracted = extractTextFromResults({
    job_id: "job-1234",
    status: "completed",
    documents: [
      {
        pages: [
          {
            page_number: 2,
            blocks: [{ text: "Second page", reading_order: 1 }],
          },
          {
            page_number: 1,
            blocks: [
              { text: "Body paragraph.", reading_order: 2 },
              { text: "Heading", reading_order: 1 },
            ],
          },
        ],
      },
    ],
  });

  assert.equal(extracted.pageCount, 2);
  assert.equal(extracted.text, "Heading\nBody paragraph.\n\nSecond page");
});

test("validates job id and language codes", () => {
  assert.equal(isValidJobId("019fb7da-5106-7839-adc6-4245e437dfe6"), true);
  assert.equal(isValidJobId("../etc/passwd"), false);
  assert.equal(isValidJobId("ab"), false);
  assert.equal(isSupportedLanguage("en-IN"), true);
  assert.equal(isSupportedLanguage("hi-IN"), true);
  assert.equal(isSupportedLanguage("fr-FR"), false);
});

test("detects nearly empty unreadable text", () => {
  assert.equal(countNonWhitespace("  hi \n\t") < MIN_READABLE_CHARS, true);
  assert.equal(
    countNonWhitespace("This is a clear readable sentence from a book page.") >=
      MIN_READABLE_CHARS,
    true,
  );
});
