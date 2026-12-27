import test from "node:test";
import assert from "node:assert/strict";
import { profileFields } from "../lib/identity";

test("optional profile details trim safely, reject extra owner fields and limit both inputs", () => {
  const fields = { name: " महक ", profession: "Student" };
  assert.equal(profileFields.parse(fields).name, "महक");
  for (const bad of [{ name: "n".repeat(61) }, { profession: "p".repeat(81) }, { visitor_id: "another" }]) {
    assert.equal(profileFields.safeParse({ ...fields, ...bad }).success, false);
  }
});
