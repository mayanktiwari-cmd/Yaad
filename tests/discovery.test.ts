import test from "node:test";
import assert from "node:assert/strict";
import { discoveryQuote } from "../lib/discovery";

test("finds later verbatim evidence and discounts common terms", () => {
  const source = "Introductory material. ".repeat(50) + "Stellar fusion creates carbon.";
  const quote = discoveryQuote(source, [
    { title: "Carbon", quote: "Helium fusion in stars. Introductory material." },
    { title: "Introduction", quote: "Introductory material." },
  ]);
  assert.ok(source.includes(quote) && quote.length <= 480);
  assert.match(quote, /Stellar fusion creates carbon/);
});

test("uses original Indic text and a deterministic opening with no shared words", () => {
  const source = "अध्याय ".repeat(130) + "प्रकाश संश्लेषण के लिए ऊर्जा चाहिए।";
  assert.match(discoveryQuote(source, [{ title: "प्रकाश", quote: "ऊर्जा" }]), /प्रकाश/);
  assert.equal(discoveryQuote(source, []), source.slice(0,480).trim());
});
