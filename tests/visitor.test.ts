import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import {
  readCookieHeader,
  signVisitorId,
  verifyVisitorCookie,
} from "../lib/visitor";

const SECRET = randomBytes(32).toString("hex");
const VALID_ID = "550e8400-e29b-41d4-a716-446655440000";

test("signs and verifies a valid visitor id cookie", () => {
  const token = signVisitorId(VALID_ID, SECRET);
  assert.equal(verifyVisitorCookie(token, SECRET), VALID_ID);
});

test("rejects tampered cookie, wrong secret, or malformed values", () => {
  const token = signVisitorId(VALID_ID, SECRET);
  assert.equal(verifyVisitorCookie(token, randomBytes(32).toString("hex")), null);
  assert.equal(verifyVisitorCookie(`00000000-e29b-41d4-a716-446655440000.${token.split(".")[1]}`, SECRET), null);
  assert.equal(verifyVisitorCookie("not-a-valid-cookie", SECRET), null);
  assert.equal(verifyVisitorCookie(undefined, SECRET), null);
});

test("parses cookie header values safely", () => {
  const token = signVisitorId(VALID_ID, SECRET);
  const header = `other=1; yaad_vid=${encodeURIComponent(token)}; theme=night`;
  assert.equal(readCookieHeader(header, "yaad_vid"), token);
  assert.equal(readCookieHeader(header, "missing"), undefined);
});
