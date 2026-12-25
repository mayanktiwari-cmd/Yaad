import assert from "node:assert/strict";
import { test } from "node:test";
import {
  detectImageMime,
  MAX_UPLOAD_BYTES,
  validateUploadedImage,
} from "../lib/image-server";

const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
const FAKE_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);

test("detects real JPEG and PNG magic bytes", () => {
  assert.equal(detectImageMime(JPEG_BYTES), "image/jpeg");
  assert.equal(detectImageMime(PNG_BYTES), "image/png");
  assert.equal(detectImageMime(FAKE_BYTES), null);
});

test("accepts valid JPEG and PNG uploads", () => {
  assert.deepEqual(validateUploadedImage(JPEG_BYTES, "image/jpeg"), {
    ok: true,
    mimeType: "image/jpeg",
  });
  assert.deepEqual(validateUploadedImage(PNG_BYTES, "image/png"), {
    ok: true,
    mimeType: "image/png",
  });
});

test("rejects spoofed extension, empty, or oversized uploads", () => {
  assert.equal(validateUploadedImage(FAKE_BYTES, "image/jpeg").ok, false);
  assert.equal(validateUploadedImage(JPEG_BYTES, "image/png").ok, false);
  assert.equal(validateUploadedImage(new Uint8Array([]), "image/jpeg").ok, false);
  const big = new Uint8Array(MAX_UPLOAD_BYTES + 1);
  big.set(JPEG_BYTES);
  assert.equal(validateUploadedImage(big, "image/jpeg").ok, false);
});
