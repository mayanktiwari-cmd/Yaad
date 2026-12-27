import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

test("Google preview config keeps email settings, isolates the provider and reuses only the ID", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "yaad-preview-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const source = join(cwd, "amplify.jsonc");
  const output = join(cwd, "out/yaad-preview.jsonc");
  const original = readFileSync("amplify.jsonc", "utf8");
  writeFileSync(source, original);
  const run = (clientId?: string) => spawnSync(process.execPath, [resolve("scripts/prepare-google-preview.mjs")], {
    cwd, env: { NODE_ENV: "test", GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: "never-include-this" },
  }).status;
  const id = "12345-test.apps.googleusercontent.com";
  assert.notEqual(run(), 0);
  assert.notEqual(run("invalid"), 0);
  assert.equal(run(id), 0);
  assert.equal(readFileSync(source, "utf8"), original);
  const expected = JSON.parse(original);
  expected.env.preview.backend = { auth: { ...expected.backend.auth, socialProviders: {
    google: { clientId: id, clientSecret: "${env:GOOGLE_CLIENT_SECRET}" },
  } } };
  assert.deepEqual(JSON.parse(readFileSync(output, "utf8")), expected);
  writeFileSync(source, original.replace('"Yaad"', '"Yaad v2"'));
  assert.equal(run(), 0);
  const refreshed = JSON.parse(readFileSync(output, "utf8")).env.preview.backend.auth;
  assert.equal(refreshed.appName, "Yaad v2");
  assert.equal(refreshed.socialProviders.google.clientId, id);
});
