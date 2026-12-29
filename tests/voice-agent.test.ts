import assert from "node:assert/strict";
import { test } from "node:test";
import { callMessage, liveFailure, providerFailure } from "../lib/live-errors";
import { openCall, voiceAgent } from "../lib/sarvam/voice-agent";
import { offline } from "./sarvam-mock";

const ids = { SARVAM_AGENT_API_KEY: "agent-placeholder", SARVAM_AGENT_ORG_ID: "org-1", SARVAM_AGENT_WORKSPACE_ID: "space_1", SARVAM_AGENT_APP_ID: "app-1" };

test("the live tutor requires its own server credential and valid agent ids", (t) => {
  offline(t);
  assert.equal(voiceAgent(), null);
  Object.assign(process.env, ids);
  assert.deepEqual(voiceAgent(), { org_id: "org-1", workspace_id: "space_1", app_id: "app-1" });
  delete process.env.SARVAM_AGENT_API_KEY;
  assert.equal(voiceAgent(), null);
  Object.assign(process.env, ids);
  process.env.SARVAM_AGENT_APP_ID = "../../other";
  assert.equal(voiceAgent(), null);
});

test("a call uses our agent, keeps the key on the server and accepts only Sarvam's secure address", async (t) => {
  offline(t);
  Object.assign(process.env, ids);
  const agent = voiceAgent();
  assert.ok(agent);
  let url = "wss://apps.sarvam.ai/ws?signature=once";
  const calls = t.mock.method(globalThis, "fetch", async (target: string, init: RequestInit) => {
    assert.equal(target, "https://apps.sarvam.ai/api/app-runtime/orgs/org-1/workspaces/space_1/apps/app-1/url?interaction_type=call");
    assert.equal(new Headers(init.headers).get("x-api-key"), "agent-placeholder");
    assert.equal(init.redirect, "error");
    return Response.json({ url, reference_id: "call-1", extra: "dropped" });
  });
  assert.deepEqual(await openCall(agent), { url, reference_id: "call-1" });
  for (url of ["wss://sarvam.ai.example.com/ws", "ws://apps.sarvam.ai/ws", "https://apps.sarvam.ai", "nonsense"]) {
    await assert.rejects(openCall(agent), /unexpected response/);
  }
  assert.ok(calls.mock.callCount() > 1);
});

test("live tutor distinguishes API access, billing, agent visibility and temporary failures", () => {
  for (const [status, hint] of [
    [401, /key \(401\)/], [402, /payment.*402/], [403, /permissions/],
    [404, /commit a version/], [429, /too many calls/], [504, /too long/],
  ] as const) {
    const body = providerFailure(status);
    const error = Object.assign(new Error("Server error: " + JSON.stringify(body)), { statusCode: 502 });
    assert.match(callMessage(error), hint);
  }
  assert.match(callMessage(new Error(JSON.stringify(liveFailure("limit")))), /tomorrow/);
  assert.match(callMessage(new DOMException("private", "NotAllowedError")), /Allow microphone/);
  assert.match(callMessage(Object.assign(new Error("private"), { statusCode: 401 })), /session expired/);
  assert.doesNotMatch(callMessage(new Error('{"code":"voice_unknown","error":"private"}')), /private/);
});
