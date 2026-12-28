// Label cases one at a time. Model scores stay hidden so they cannot sway you.
// Run: npm run eval:label          Every answer is saved at once. Press q to stop.
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const yesNo = { y: true, n: false };
const sets = {
  grading: { label: "human_score", keys: { 0: 0, 1: 1, 2: 2, 3: 3 }, show: ["question", "reference_answer", "user_answer"],
    ask: "Score: 0 wrong or off-topic · 1 mostly wrong · 2 mostly right, misses a key point · 3 right and complete" },
  stuck: { label: "human", keys: yesNo, show: ["passage", "message"], ask: "Is the student still stuck? y / n" },
  connections: { label: "human", keys: yesNo, show: ["idea_a", "idea_b"], ask: "Would linking these two ideas help a student? y / n" },
  sidechat: { label: "human", keys: yesNo, show: ["reading", "question", "answer"], ask: "Is the whole answer supported by the reading? y / n" },
};
if (!process.stdin.isTTY) throw new Error("Run this in a terminal.");

function key() {
  return new Promise((resolve) => {
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.once("data", (data) => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      resolve(data.toString().toLowerCase());
    });
  });
}

const only = process.argv[2];
for (const [name, { label, keys, show, ask }] of Object.entries(sets)) {
  const path = `eval/data/${name}.jsonl`;
  if ((only && only !== name) || !existsSync(path)) continue;
  const rows = readFileSync(path, "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line));
  const save = () => writeFileSync(path, rows.map((row) => JSON.stringify(row) + "\n").join(""));
  const ready = rows.filter((row) => show.every((field) => row[field]));
  let i = ready.findIndex((row) => row[label] === null || row[label] === undefined);
  while (i >= 0 && i < ready.length) {
    const row = ready[i];
    const count = ready.filter((item) => item[label] !== null && item[label] !== undefined).length;
    console.clear();
    console.log(`${name} · ${count} of ${ready.length} labelled\n`);
    for (const field of show) console.log(`${field.replaceAll("_", " ").toUpperCase()}\n${row[field]}\n`);
    console.log(`${ask}\nb = back · q = stop`);
    const pressed = await key();
    if (pressed === "q" || pressed === "\u0003") process.exit(0);
    if (pressed === "b") { i = Math.max(0, i - 1); continue; }
    if (!Object.hasOwn(keys, pressed)) continue;
    row[label] = keys[pressed];
    save();
    i += 1;
  }
}
console.log("\nAll labelled. Run npm run eval to update eval/RESULTS.md.");
