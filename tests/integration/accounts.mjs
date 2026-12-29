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

const profile = { name: "Learner", profession: "Student" };
assert.equal((await b("identity", "PUT", { ...profile, answer_language: "ta-IN" })).status, 200);
assert.equal((await a("identity", "PUT", { ...profile, answer_language: "kn-IN" })).status, 200);
assert.equal((await a("identity")).body.identity.answer_language, "kn-IN");
assert.equal((await b("identity")).body.identity.answer_language, "ta-IN");
assert.equal((await a("identity", "PUT", { ...profile, answer_language: "xx-IN" })).status, 400);
assert.equal((await a("identity", "PUT", { ...profile, answer_language: null })).status, 200);
assert.equal((await a("identity")).body.identity.answer_language, null);
assert.equal((await b("identity")).body.identity.answer_language, "ta-IN");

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

const point = { id: materialId, paragraph: 2, page: 1, fraction: 0.25, horizontal: 0,
  zoom: 100, text_mode: true, closed: true, at: new Date().toISOString() };
assert.equal((await a("positions", "POST", point)).status, 404);
assert.equal((await b("positions", "POST", point)).status, 200);
assert.equal((await b("positions", "POST", { ...point, paragraph: 0, at: "2020-01-01T00:00:00.000Z" })).status, 200);
assert.equal((await b("positions")).body.readings[0].paragraph, 2);
assert.equal((await a("positions")).body.readings.some((item) => item.material_id === materialId), false);

const sample = await a("demo", "POST");
assert.equal(sample.status, 201);
assert.equal((await a("demo", "POST")).body.materialId, sample.body.materialId);
assert.notEqual((await b("demo", "POST")).body.materialId, sample.body.materialId);

const lesson = { topic: "How does rain form?", answer: "Droplets fall when they grow heavy." };
assert.equal((await b("learn/latest", "PUT", lesson)).status, 200);
assert.equal((await a("learn/latest")).body.lesson, null);
assert.equal((await a("learn/latest", "DELETE")).status, 200);
assert.deepEqual((await b("learn/latest")).body.lesson, lesson);
assert.equal((await b("learn/latest", "PUT", { ...lesson, visitor_id: "other" })).status, 400);
assert.equal((await b("learn/latest", "PUT", {
  ...lesson, web: { facts: [{ text: "Test evidence.", url: "javascript:alert(1)" }] },
})).status, 400);
assert.equal((await b("profile", "DELETE")).status, 200);
assert.equal((await b("learn/latest")).body.lesson, null);

const scope = (await a("session")).body.bookScope;
assert.ok(scope);
assert.equal((await a("session")).body.bookScope, scope);
assert.notEqual((await b("session")).body.bookScope, scope);
assert.equal((await a("profile", "DELETE")).body.bookScope, scope);
