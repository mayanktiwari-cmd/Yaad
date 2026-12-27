import assert from "node:assert/strict";
import test from "node:test";
import { googleSignInUrl, isAuthLanding } from "../lib/auth-redirect";

test("Amplify can finish either redirect flow on the home page", () => {
  assert.ok(isAuthLanding({ amplifygen3_resume: "handle" }));
  assert.ok(isAuthLanding({ amplifygen3_code: "code" }));
  assert.ok(isAuthLanding({ amplifygen3_mode: "token", error: "access_denied" }));
  assert.equal(isAuthLanding({}), false);
  assert.equal(isAuthLanding({ id: "reading", code: "example", error: "example" }), false);
});

test("preserve Google's OAuth URL including state and reject other destinations", () => {
  const url = "https://accounts.google.com/o/oauth2/v2/auth?state=test%2Bstate&client_id=test";
  assert.equal(googleSignInUrl(url), url);
  for (const bad of [undefined, null, "", "/login", "http://accounts.google.com/",
    "https://accounts.google.com.example.org/", "https://someone@accounts.google.com/",
    "https://accounts.google.com:444/", "javascript:alert(1)", "blob:https://accounts.google.com/test"]) {
    assert.throws(() => googleSignInUrl(bad));
  }
});
