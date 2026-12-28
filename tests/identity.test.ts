import test from "node:test";
import assert from "node:assert/strict";
import { profileFields } from "../lib/identity";
import { languages } from "../lib/languages";

test("optional profile details trim safely, reject extra owner fields and limit both inputs", () => {
  const fields = { name: " महक ", profession: "Student" };
  assert.equal(profileFields.parse(fields).name, "महक");
  for (const bad of [{ name: "n".repeat(61) }, { profession: "p".repeat(81) }, { visitor_id: "another" }]) {
    assert.equal(profileFields.safeParse({ ...fields, ...bad }).success, false);
  }
});

test("the answer preference accepts every supported language, automatic matching and older profiles", () => {
  const fields = { name: "", profession: "" };
  assert.deepEqual(profileFields.parse(fields), fields);
  for (const answer_language of [...languages, null]) {
    assert.deepEqual(profileFields.parse({ ...fields, answer_language }), { ...fields, answer_language });
  }
  for (const answer_language of ["auto", "en", "xx-IN", "", 1, {}]) {
    assert.equal(profileFields.safeParse({ ...fields, answer_language }).success, false);
  }
});
