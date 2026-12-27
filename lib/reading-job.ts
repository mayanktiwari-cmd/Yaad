import { createHmac, timingSafeEqual } from "node:crypto";
import { getVisitorSecret } from "./visitor";
import { isValidJobId } from "./sarvam/doc-ai";

// Bind the short-lived polling handle to the same workspace that paid for the upload.
function signature(owner: string, handle: string) {
  return createHmac("sha256", getVisitorSecret()).update("read-job:" + owner + ":" + handle).digest("base64url");
}

export function issueJob(owner: string, id: string, time = Date.now()) {
  if (!isValidJobId(id)) throw new Error("Invalid provider job identifier");
  const handle = id + "." + (time + 120000);
  return handle + "." + signature(owner, handle);
}

export function verifyJob(owner: string, token: string, time = Date.now()) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [id, expiry, tag] = parts;
  if (!isValidJobId(id) || !/^\d{13}$/.test(expiry) || Number(expiry) <= time) return null;
  const expected = Buffer.from(signature(owner, id + "." + expiry));
  const received = Buffer.from(tag);
  return received.length === expected.length && timingSafeEqual(received, expected) ? id : null;
}
