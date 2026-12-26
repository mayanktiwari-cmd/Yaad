import assert from "node:assert/strict";
import { test } from "node:test";
import { noteRequest } from "../lib/note-request";
import { DataFailure, reportFailure } from "../lib/server-failure";
import { getVisitorOrError } from "../lib/visitor-http";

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
  fetchMock.mock.mockImplementation(async () => Response.json({ notes: [] }));
  assert.deepEqual(await noteRequest("/api/notes", "Retry."), { notes: [] });
});

test("a missing signing secret returns a readable session error and logs the cause privately", async (t) => {
  const logs = t.mock.method(console, "error", () => undefined);
  const previous = process.env.VISITOR_SECRET;
  delete process.env.VISITOR_SECRET;
  try {
    const result = getVisitorOrError(new Request("http://localhost/api/notes"));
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
