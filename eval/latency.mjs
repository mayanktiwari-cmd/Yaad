// Time real answers on a deployed site. Uses a new guest and the sample reading,
// then deletes that guest's data. Run: node eval/latency.mjs https://your-site
import { appendFileSync } from "node:fs";

const base = process.argv[2];
if (!base || !URL.canParse(base)) throw new Error("Give the site address.");
const save = process.argv.includes("--save");
const questions = [
  "What is active recall?", "Why does testing yourself feel harder?", "How should I space my reviews?",
  "What does interleaving do?", "इसे सरल हिंदी में समझाइए।",
];
const call = (path, init = {}) => fetch(new URL(path, base), { ...init, signal: AbortSignal.timeout(60_000) });
const start = await call("/api/demo", { method: "POST" });
const cookie = start.headers.getSetCookie().map((value) => value.split(";")[0]).join("; ");
if (!start.ok || !cookie) throw new Error("Could not start a guest: HTTP " + start.status);
const { materialId } = await start.json();
const rows = [];

try {
  for (const question of questions) {
    const began = performance.now();
    const response = await call(`/api/materials/${materialId}/chat`, {
      method: "POST", headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify({ question, passage: "", web: false }),
    });
    if (!response.ok) throw new Error("Chat failed: HTTP " + response.status);
    const decoder = new TextDecoder();
    let first;
    let all = "";
    for await (const bytes of response.body) {
      all += decoder.decode(bytes, { stream: true });
      if (all.includes('"type":"text"')) first ??= performance.now() - began;
    }
    const total = performance.now() - began;
    if (all.includes('"type":"error"')) throw new Error("Chat failed while writing.");
    // Builds without streaming show nothing until the whole answer arrives.
    rows.push({ step: "First words of an answer", ms: Math.round(first ?? total) });
    rows.push({ step: "Answer checked and saved", ms: Math.round(total) });
  }
} finally {
  const cleanup = await call("/api/profile", { method: "DELETE", headers: { cookie } });
  console.info("Guest data deleted:", cleanup.ok);
}
for (const step of new Set(rows.map((row) => row.step))) {
  const times = rows.filter((row) => row.step === step).map((row) => row.ms).sort((a, b) => a - b);
  console.info(`${step}: median ${times[times.length >> 1]} ms, slowest ${times.at(-1)} ms (${times.length} questions)`);
}
if (save) appendFileSync("eval/data/latency.jsonl", rows.map((row) => JSON.stringify(row) + "\n").join(""));
