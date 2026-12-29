// Read-only deployment probe. Never reuse a personal cookie or print a response body.
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:3000");
if (base.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(base.hostname)) {
  throw new Error("Use HTTPS for remote previews.");
}
async function probe(path, key) {
  const start = performance.now();
  const response = await fetch(new URL(path, base), { redirect: "error", signal: AbortSignal.timeout(12000) });
  assert.equal(response.status, 200, path);
  if (key) {
    assert.match(response.headers.get("content-type") ?? "", /application\/json/);
    assert.match(response.headers.get("cache-control") ?? "", /no-store/);
    const data = await response.json();
    if (key === "lesson") assert.equal(data.lesson, null, "A fresh guest should have no saved lesson.");
    else assert.ok(Array.isArray(data[key]) && data[key].length === 0, "Expected empty guest " + path);
  } else {
    assert.match(await response.text(), path === "/read?mode=book" ? /Open PDF book/ : /Yaad/);
  }
  return Math.round(performance.now() - start);
}
for (const path of ["/", "/login", "/learn", "/read", "/read?mode=book"]) console.info(path, await probe(path), "ms");
const requests = [["/api/notes","notes"], ["/api/positions","readings"], ["/api/materials","materials"]];
const times = await Promise.all([...requests, ...requests].map(([path,key]) => probe(path,key)));
console.info("Six independent guest reads passed. Slowest request", Math.max(...times), "ms");
console.info("Memory challenge queue", await probe("/api/revise?view=memory", "items"), "ms");
console.info("Private lesson storage", await probe("/api/learn/latest", "lesson"), "ms");
