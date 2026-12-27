import assert from "node:assert/strict";
import test from "node:test";
import { checkpoint } from "../lib/positions";

test("reject malformed or unscoped reading checkpoints", () => {
  const ok = { id: crypto.randomUUID(), page: 2, paragraph: 0, fraction: 0.3, horizontal: 0,
    text_mode: false, zoom: 125, at: new Date().toISOString(), closed: true };
  assert.ok(checkpoint.safeParse(ok).success);
  for (const change of [{ visitor_id: "other" }, { page: 0 }, { paragraph: -1 }, { zoom: 92 }, { fraction: 2 }]) {
    assert.equal(checkpoint.safeParse({ ...ok, ...change }).success, false);
  }
});
