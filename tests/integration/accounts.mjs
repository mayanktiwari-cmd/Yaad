// Run only against a disposable local instance with two dedicated test sessions.
import assert from "node:assert/strict";

const origin = new URL(process.env.TEST_ORIGIN);
assert.equal(origin.hostname, "127.0.0.1");
function account(cookie) {
  assert.ok(cookie);
  return async (path, method = "GET", data) => {
    const response = await fetch(new URL("/api/" + path, origin), {
      method, headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify(data), redirect: "error",
    });
    return { status: response.status, body: await response.json() };
  };
}
const a = account(process.env.TEST_COOKIE_A);
const b = account(process.env.TEST_COOKIE_B);
for (const user of [a, b]) assert.equal((await user("session")).body.signedIn, true);

const created = await b("materials", "POST", { title: "Private", extractedText: "Water becomes vapour." });
assert.equal(created.status, 201);
const materialId = created.body.material.id;
const body = "Original sentence";
const saved = await b("notes", "POST", { title: "Private", body, kind: "notebook", materialId });
assert.equal(saved.status, 201);
const id = saved.body.note.id;
assert.equal((await a("materials/" + materialId)).status, 404);
assert.equal((await a("notes")).body.notes.some((n) => n.id === id), false);
assert.equal((await a("notes/" + id, "PATCH", { title: "Changed", body: "Other" })).status, 404);
assert.equal((await a("notes/" + id, "PATCH", {
  append: { title: "New", body: "Other" }, updatedAt: saved.body.note.updatedAt,
})).status, 404);
assert.equal((await b("notes")).body.notes.find((n) => n.id === id)?.body, body);
