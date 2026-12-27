import assert from "node:assert/strict";
import { test } from "node:test";
import { noteRequest } from "../lib/note-request";
import { DataFailure, reportFailure } from "../lib/server-failure";
import { noteCursor, notePage, NOTE_PAGE_SIZE } from "../lib/note-page";
import { createNoteSaver } from "../lib/save-note";
import { getVisitorOrError, jsonWithVisitor } from "../lib/visitor-http";

test("an HTML route miss or malformed JSON never reaches the reader as a parser error", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch");
  for (const type of ["text/html", "application/json"]) {
    fetchMock.mock.mockImplementation(async () => new Response("<!DOCTYPE html>", {
      status: 404, headers: { "content-type": type },
    }));
    await assert.rejects(noteRequest("/api/notes", "Try again."), { message: "Try again." });
  }
});

test("notes preserve validation hints and hide server errors", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch");
  fetchMock.mock.mockImplementation(async () => Response.json({ error: "Check the title." }, { status: 400 }));
  await assert.rejects(noteRequest("/api/notes", "Retry."), { message: "Check the title." });
  fetchMock.mock.mockImplementation(async () => Response.json({ error: "SQL details" }, { status: 500 }));
  await assert.rejects(noteRequest("/api/notes", "Retry."), { message: "Retry." });
  fetchMock.mock.mockImplementation(async () => Response.json({ error: "private", code: "format" }, { status: 502 }));
  await assert.rejects(noteRequest("/chat", "Retry."), /incomplete response/);
  fetchMock.mock.mockImplementation(async () => Response.json({ notes: [] }));
  assert.deepEqual(await noteRequest("/api/notes", "Retry."), { notes: [] });
});

test("a missing signing secret returns a readable session error and logs the cause privately", async (t) => {
  const logs = t.mock.method(console, "error", () => undefined);
  const previous = process.env.VISITOR_SECRET;
  delete process.env.VISITOR_SECRET;
  try {
    const result = await getVisitorOrError(new Request("http://localhost/api/notes"));
    assert.equal(result.ok, false);
    assert.equal(result.response.status, 500);
    assert.deepEqual(await result.response.json(), {
      error: "Could not start your session. Please try again later.",
    });
    assert.match(JSON.stringify(logs.mock.calls[0].arguments), /invalid VISITOR_SECRET/);
  } finally {
    if (previous !== undefined) process.env.VISITOR_SECRET = previous;
  }
});

test("database errors retain a diagnostic code without logging note text", (t) => {
  const logs = t.mock.method(console, "error", () => undefined);
  const failure = new DataFailure("Could not save note", "23503");
  failure.message = "Rejected row containing private text";
  assert.equal(reportFailure("POST notes", failure, "Retry."), "Retry.");
  assert.deepEqual(JSON.parse(String(logs.mock.calls[0].arguments[0])), {
    operation: "POST notes", cause: "Could not save note (23503)",
  });
  reportFailure("POST notes", new Error("private text"), "Retry.");
  assert.doesNotMatch(JSON.stringify(logs.mock.calls[1].arguments), /private text/);
});

test("a lost response reuses the submission ID and a completed save clears it", async (t) => {
  const save = createNoteSaver();
  const ids: string[] = [];
  const stub = t.mock.method(globalThis, "fetch");
  stub.mock.mockImplementation(async (_url, init) => {
    ids.push(JSON.parse(String(init?.body)).requestId);
    if (ids.length === 1) throw new TypeError("offline");
    return Response.json({ note: { id: "saved" } });
  });
  const note = { kind: "sticky" as const, title: "Title", body: "Body", materialId: null };
  await assert.rejects(save(note), /Retry/);
  await save(note);
  await save(note);
  assert.ok(ids[0]);
  assert.equal(ids[0], ids[1]);
  assert.notEqual(ids[1], ids[2]);
});

test("an edited note after a failed request uses a new submission ID", async (t) => {
  const save = createNoteSaver();
  const ids: string[] = [];
  const stub = t.mock.method(globalThis, "fetch");
  stub.mock.mockImplementation(async (_url, init) => {
    ids.push(JSON.parse(String(init?.body)).requestId);
    return new Response(null, { status: 503 });
  });
  for (const body of ["First", "Edited"]) {
    await assert.rejects(save({ kind: "notebook", title: "Title", body, materialId: null }));
  }
  assert.notEqual(ids[0], ids[1]);
});

test("the notes cursor preserves microseconds and rejects invalid filter syntax", () => {
  const updated = "2026-12-26T00:00:00.123456+00:00";
  const rows = Array.from({ length: NOTE_PAGE_SIZE + 1 }, () => ({
    id: crypto.randomUUID(), updatedAt: updated, createdAt: updated, title: "Example",
    body: "Sample", kind: "sticky" as const, materialId: null, ideaId: null,
    header: "", footer: "", sourceQuote: "",
  }));
  const { notes, nextCursor } = notePage(rows);
  assert.equal(notes.length, NOTE_PAGE_SIZE);
  assert.deepEqual(noteCursor.parse(nextCursor), [updated, notes.at(-1)?.id]);
  assert.equal(notePage(notes).nextCursor, null);
  assert.equal(noteCursor.safeParse(nextCursor + ",invalid").success, false);
  assert.equal(noteCursor.safeParse("bad timestamp|" + rows[0].id).success, false);
});

test("visitor data is never eligible for shared caching", () => {
  const response = jsonWithVisitor({ notes: [] }, 200, { visitorId: "test", setCookieHeader: null });
  assert.equal(response.headers.get("cache-control"), "private, no-store");
});
