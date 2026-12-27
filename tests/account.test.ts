import assert from "node:assert/strict";
import test from "node:test";
import { verifiedAccount, accountOwner } from "../lib/account";
import { isUuid } from "../lib/materials";

test("account ownership comes from Amplify, ignoring client claims and unverifiable sessions", async (t) => {
  process.env.AMPLIFY_BACKEND_URL = "https://test.invalid";
  process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY = "test-key";
  const request = new Request("https://example.org/api/notes?visitor_id=b", {
    headers: { cookie: "amplifygen3.session_token=sample", "x-user-id": "b" },
  });
  const backend = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ user: { id: "a", email: "a@example.org" }, session: { id: "test" } }));
  assert.equal(await verifiedAccount(request), accountOwner("a"));
  assert.notEqual(accountOwner("a"), accountOwner("b"));
  assert.ok(isUuid(accountOwner("a")));
  backend.mock.mockImplementation(async () => Response.json(null));
  assert.equal(await verifiedAccount(request), null);
  assert.equal(await verifiedAccount(new Request("https://example.org/")), undefined);
});
