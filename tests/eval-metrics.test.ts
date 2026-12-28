import assert from "node:assert/strict";
import { test } from "node:test";
import {
  characterErrorRate,
  confusionMatrix,
  exactAgreement,
  keywordOverlapScore,
  medianAndSlowest,
  precisionRecall,
  quadraticWeightedKappa,
  withinOneAgreement,
} from "../eval/metrics";
import { fillPredictions, labelled, type Row } from "../eval/cases";

test("computes grading agreement, confusion matrix, and QWK", () => {
  const truth = [0, 1, 2, 3] as const;
  const preds = [0, 1, 3, 3] as const;
  assert.equal(exactAgreement([...preds], [...truth]), 0.75);
  assert.equal(withinOneAgreement([...preds], [...truth]), 1);
  assert.equal(quadraticWeightedKappa([...truth], [...truth]), 1);
  assert.ok(quadraticWeightedKappa([...preds], [...truth]) > 0.8);
  assert.deepEqual(confusionMatrix([...preds], [...truth]), [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 0, 1],
    [0, 0, 0, 1],
  ]);
});

test("computes keyword overlap baseline, precision/recall, CER, and latency", () => {
  assert.equal(keywordOverlapScore("", "Active recall strengthens memory."), 0);
  assert.equal(
    keywordOverlapScore(
      "Active recall strengthens long-term memory.",
      "Active recall strengthens long-term memory.",
    ),
    3,
  );
  assert.deepEqual(precisionRecall([true, true, false], [true, false, true]), {
    precision: 0.5,
    recall: 0.5,
  });
  assert.equal(characterErrorRate("abc", "abc"), 0);
  assert.ok(Math.abs(characterErrorRate("axc", "abc") - 1 / 3) < 1e-9);
  assert.deepEqual(medianAndSlowest([100, 300, 200]), {
    median: 200,
    slowest: 300,
  });
});

test("predictions fill gaps, never touch human labels and leave failures for another run", async (t) => {
  t.mock.method(console, "error", () => undefined);
  const rows: Row[] = [{ id: "a", human: true }, { id: "b", human: null }, { id: "c", human: null, predicted: false }, { id: "d", human: false }];
  const result = await fillPredictions(rows, "predicted", async ({ id }) => {
    if (id === "b") throw new Error("busy");
    return id === "d" ? { predicted: true, human: true } : { predicted: true };
  });
  assert.deepEqual(result, { done: 1, failed: 2 });
  assert.deepEqual(rows, [{ id: "a", human: true, predicted: true }, { id: "b", human: null }, { id: "c", human: null, predicted: false }, { id: "d", human: false }]);
  assert.deepEqual(labelled(rows, "human", "predicted").map(({ id }) => id), ["a"]);
});
