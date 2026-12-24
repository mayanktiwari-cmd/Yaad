import assert from "node:assert/strict";
import { test } from "node:test";
import { fitDimensions, formatBytes, isAllowedImageType } from "../lib/image";

test("allows only JPEG and PNG MIME types", () => {
  assert.equal(isAllowedImageType("image/jpeg"), true);
  assert.equal(isAllowedImageType("image/png"), true);
  assert.equal(isAllowedImageType("image/webp"), false);
  assert.equal(isAllowedImageType("application/pdf"), false);
  assert.equal(isAllowedImageType(""), false);
});

test("keeps small images unchanged", () => {
  assert.deepEqual(fitDimensions(800, 1200, 1600), { width: 800, height: 1200 });
});

test("scales portrait image down to max side", () => {
  assert.deepEqual(fitDimensions(3000, 4000, 1600), {
    width: 1200,
    height: 1600,
  });
});

test("scales landscape image down to max side", () => {
  assert.deepEqual(fitDimensions(4000, 2000, 1600), {
    width: 1600,
    height: 800,
  });
});

test("rejects zero or negative dimensions", () => {
  assert.throws(() => fitDimensions(0, 100), /positive/);
  assert.throws(() => fitDimensions(100, -5), /positive/);
});

test("formats byte sizes cleanly", () => {
  assert.equal(formatBytes(512), "512 B");
  assert.equal(formatBytes(2048), "2.0 KB");
  assert.equal(formatBytes(2 * 1024 * 1024), "2.00 MB");
});
