import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  characterErrorRate,
  confusionMatrix,
  exactAgreement,
  keywordOverlapScore,
  medianAndSlowest,
  precisionRecall,
  quadraticWeightedKappa,
  withinOneAgreement,
  type GradeLabel,
} from "./metrics";
import { labelled, type Row } from "./cases";

function readJsonl<T>(filePath: string): T[] {
  if (!existsSync(filePath)) return [];
  return readFileSync(filePath, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => JSON.parse(line) as T);
}

interface GradingRow extends Row {
  split: "tune" | "test";
  user_answer: string;
  reference_answer: string;
  human_score: GradeLabel;
  prism_score?: GradeLabel;
  prism_top_prob?: number;
  sarvam105b_score?: GradeLabel;
}

interface PairRow extends Row {
  predicted: boolean;
  human: boolean;
}

interface OcrRow {
  ocr_text: string;
  human_text: string;
}

interface LatencyRow {
  step: string;
  ms: number;
}

function pct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

function main() {
  const dataDir = join(process.cwd(), "eval", "data");
  const outPath = join(process.cwd(), "eval", "RESULTS.md");

  const all = (name: string) => readJsonl<Row>(join(dataDir, `${name}.jsonl`));
  const pairs = (name: string) => labelled<PairRow>(all(name), "human", "predicted");
  const grading = labelled<GradingRow>(all("grading"), "human_score", "prism_score");
  const connections = pairs("connections");
  const stuck = pairs("stuck");
  const sidechat = pairs("sidechat");
  const ocr = readJsonl<OcrRow>(join(dataDir, "ocr.jsonl"));
  const latency = readJsonl<LatencyRow>(join(dataDir, "latency.jsonl"));

  const lines: string[] = [
    "# Yaad Evaluation Results",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "> A person gives every label in `eval/data/*.jsonl`, without seeing the model's score. The test cases were drafted with AI help and are not real student work. Sections without labels stay empty.",
    "",
  ];

  if (grading.length === 0) {
    lines.push("## 1. Grading (80 human-labelled answers)", "- Status: **Cases and model scores are ready. Awaiting the author\'s labels** (`npm run eval:label grading`).", "");
  } else {
    const testRows = grading.filter((r) => r.split === "test");
    const sample = testRows.length > 0 ? testRows : grading;
    const truth = sample.map((r) => r.human_score);
    const kwPreds = sample.map((r) =>
      keywordOverlapScore(r.user_answer, r.reference_answer),
    );
    lines.push(
      `## 1. Grading (${sample.length} test rows, ${grading.length} total)`,
      sample.length < 50 ? "- Note: small sample size." : "",
      `- Keyword baseline: exact ${pct(exactAgreement(kwPreds, truth))}, within-1 ${pct(withinOneAgreement(kwPreds, truth))}, QWK ${quadraticWeightedKappa(kwPreds, truth).toFixed(3)}`,
    );

    const prismRows = sample.filter((r) => typeof r.prism_score === "number");
    if (prismRows.length > 0) {
      const pTruth = prismRows.map((r) => r.human_score);
      const pPreds = prismRows.map((r) => r.prism_score!);
      const notSure = prismRows.filter((r) => (r.prism_top_prob ?? 1) < 0.55).length;
      const cm = confusionMatrix(pPreds, pTruth);
      lines.push(
        `- Sarvam Prism: exact ${pct(exactAgreement(pPreds, pTruth))}, within-1 ${pct(withinOneAgreement(pPreds, pTruth))}, QWK ${quadraticWeightedKappa(pPreds, pTruth).toFixed(3)}, "Not sure" ${pct(notSure / prismRows.length)}`,
        `- Prism 4x4 confusion matrix (rows=human 0..3, cols=pred 0..3): \`${JSON.stringify(cm)}\``,
      );
    }
    const llmRows = sample.filter((r) => typeof r.sarvam105b_score === "number");
    if (llmRows.length > 0) {
      const lTruth = llmRows.map((r) => r.human_score);
      const lPreds = llmRows.map((r) => r.sarvam105b_score!);
      lines.push(
        `- Sarvam 105B: exact ${pct(exactAgreement(lPreds, lTruth))}, within-1 ${pct(withinOneAgreement(lPreds, lTruth))}, QWK ${quadraticWeightedKappa(lPreds, lTruth).toFixed(3)}`,
      );
    }
    lines.push("");
  }

  if (connections.length === 0) {
    lines.push("## 2. Connects to (20 idea pairs)", "- Status: **Cases and model scores are ready. Awaiting the author\'s labels** (`npm run eval:label connections`).", "");
  } else {
    const pr = precisionRecall(
      connections.map((c) => c.predicted),
      connections.map((c) => c.human),
    );
    lines.push(
      `## 2. Connects to (${connections.length} pairs)`,
      `- Precision: ${pct(pr.precision)} · Recall: ${pct(pr.recall)}`,
      "",
    );
  }

  if (stuck.length === 0) {
    lines.push("## 3. Stuck detection (20 follow-up messages)", "- Status: **Cases and model scores are ready. Awaiting the author\'s labels** (`npm run eval:label stuck`).", "");
  } else {
    const pr = precisionRecall(
      stuck.map((s) => s.predicted),
      stuck.map((s) => s.human),
    );
    lines.push(
      `## 3. Stuck detection (${stuck.length} messages)`,
      `- Precision: ${pct(pr.precision)} · Recall: ${pct(pr.recall)}`,
      "",
    );
  }

  if (sidechat.length === 0) {
    lines.push("## 4. Side chat groundedness (20 questions)", "- Status: **Cases and model scores are ready. Awaiting the author\'s labels** (`npm run eval:label sidechat`).", "");
  } else {
    const exact =
      sidechat.filter((s) => s.predicted === s.human).length /
      sidechat.length;
    lines.push(
      `## 4. Side chat groundedness (${sidechat.length} questions)`,
      `- Prism agrees with the person on whether the answer is supported: ${pct(exact)}`,
      "",
    );
  }

  if (ocr.length === 0) {
    lines.push("## 5. Page reading CER (10 photos)", "- Status: **Awaiting `eval/data/ocr.jsonl`**.", "");
  } else {
    const cers = ocr.map((o) => characterErrorRate(o.ocr_text, o.human_text));
    const avg = cers.reduce((a, b) => a + b, 0) / cers.length;
    lines.push(
      `## 5. Page reading CER (${ocr.length} pages)`,
      `- Mean Character Error Rate: ${pct(avg)}`,
      "",
    );
  }

  if (latency.length === 0) {
    lines.push("## 6. Live latency", "- Status: **Awaiting `eval/data/latency.jsonl`**.", "");
  } else {
    const byStep = new Map<string, number[]>();
    for (const row of latency) {
      const list = byStep.get(row.step) ?? [];
      list.push(row.ms);
      byStep.set(row.step, list);
    }
    lines.push("## 6. Live latency");
    for (const [step, vals] of byStep.entries()) {
      const stats = medianAndSlowest(vals);
      lines.push(`- ${step} (n=${vals.length}): median ${stats.median} ms, slowest ${stats.slowest} ms`);
    }
    lines.push("");
  }

  writeFileSync(outPath, `${lines.filter((l) => l !== undefined).join("\n")}\n`);
  console.info(`Wrote ${outPath}`);
}

main();
