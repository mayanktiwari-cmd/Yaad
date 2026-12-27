import assert from "node:assert/strict";
import test from "node:test";
import { issueJob, verifyJob } from "../lib/reading-job";

test("only the uploader can poll an unexpired, unmodified reading job", () => {
  process.env.VISITOR_SECRET = "isolated-test-signing-secret";
  const time = Date.now();
  const handle = issueJob("a", "test-job", time);
  assert.equal(verifyJob("a", handle, time + 60000), "test-job");
  assert.equal(verifyJob("b", handle, time), null);
  assert.equal(verifyJob("a", handle, time + 120001), null);
  assert.equal(verifyJob("a", handle.replace("test-job", "other-job"), time), null);
  assert.equal(verifyJob("a", "test-job", time), null);
});
