import assert from "node:assert/strict";
import { test } from "node:test";
import { detectUploadMime, validateUploadedDocument } from "../lib/image-server";
import { gradeRecallAnswer } from "../lib/sarvam/prism";

test("detects real PDF magic bytes and rejects PDF when image-only", () => {
  const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
  assert.equal(detectUploadMime(pdf), "application/pdf");
  assert.deepEqual(validateUploadedDocument(pdf, "application/pdf", true), {
    ok: true,
    mimeType: "application/pdf",
  });
  assert.equal(validateUploadedDocument(pdf, "application/pdf", false).ok, false);
});

test("empty quiz answer scores 0 without calling any model or needing API key", async () => {
  const prevKey = process.env.SARVAM_API_KEY;
  const prevMock = process.env.MOCK_AI;
  delete process.env.SARVAM_API_KEY;
  delete process.env.MOCK_AI;

  try {
    const res = await gradeRecallAnswer({
      sourceQuote: "Active recall strengthens memory.",
      referenceAnswer: "Testing yourself strengthens memory.",
      userAnswer: "   ",
    });
    assert.equal(res.score, 0);
    assert.equal(res.isNotSure, false);
    assert.equal(res.topProbability, 1);
  } finally {
    if (prevKey !== undefined) process.env.SARVAM_API_KEY = prevKey;
    if (prevMock !== undefined) process.env.MOCK_AI = prevMock;
  }
});
