export type GradeLabel = 0 | 1 | 2 | 3;

export function keywordOverlapScore(
  userAnswer: string,
  referenceAnswer: string,
): GradeLabel {
  const cleanUser = userAnswer.trim().toLowerCase();
  if (!cleanUser) return 0;
  const refTokens = new Set(
    referenceAnswer
      .toLowerCase()
      .split(/[\s.,;:!?()[\]{}"'।॥\-]+/)
      .filter((t) => t.length > 2),
  );
  if (refTokens.size === 0) return 0;
  let hits = 0;
  for (const tok of refTokens) {
    if (cleanUser.includes(tok)) hits += 1;
  }
  const ratio = hits / refTokens.size;
  if (ratio >= 0.6) return 3;
  if (ratio >= 0.35) return 2;
  if (ratio > 0) return 1;
  return 0;
}

export function confusionMatrix(
  preds: GradeLabel[],
  truth: GradeLabel[],
): number[][] {
  const m = [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ];
  for (let i = 0; i < Math.min(preds.length, truth.length); i += 1) {
    m[truth[i]]![preds[i]]! += 1;
  }
  return m;
}

export function exactAgreement(preds: GradeLabel[], truth: GradeLabel[]): number {
  if (truth.length === 0) return 0;
  let exact = 0;
  for (let i = 0; i < truth.length; i += 1) {
    if (preds[i] === truth[i]) exact += 1;
  }
  return exact / truth.length;
}

export function withinOneAgreement(preds: GradeLabel[], truth: GradeLabel[]): number {
  if (truth.length === 0) return 0;
  let close = 0;
  for (let i = 0; i < truth.length; i += 1) {
    if (Math.abs((preds[i] ?? 0) - (truth[i] ?? 0)) <= 1) close += 1;
  }
  return close / truth.length;
}

export function quadraticWeightedKappa(
  preds: GradeLabel[],
  truth: GradeLabel[],
): number {
  const n = truth.length;
  if (n === 0) return 0;
  const o = confusionMatrix(preds, truth);
  const histTruth = [0, 0, 0, 0];
  const histPred = [0, 0, 0, 0];
  for (let i = 0; i < n; i += 1) {
    histTruth[truth[i]!]! += 1;
    histPred[preds[i]!]! += 1;
  }

  let num = 0;
  let den = 0;
  for (let i = 0; i < 4; i += 1) {
    for (let j = 0; j < 4; j += 1) {
      const weight = ((i - j) * (i - j)) / 9;
      const expected = (histTruth[i]! * histPred[j]!) / n;
      num += weight * o[i]![j]!;
      den += weight * expected;
    }
  }
  return den === 0 ? 1 : 1 - num / den;
}

export function precisionRecall(
  preds: boolean[],
  truth: boolean[],
): { precision: number; recall: number } {
  let tp = 0;
  let fp = 0;
  let fn = 0;
  for (let i = 0; i < Math.min(preds.length, truth.length); i += 1) {
    if (preds[i] && truth[i]) tp += 1;
    else if (preds[i] && !truth[i]) fp += 1;
    else if (!preds[i] && truth[i]) fn += 1;
  }
  return {
    precision: tp + fp === 0 ? 0 : tp / (tp + fp),
    recall: tp + fn === 0 ? 0 : tp / (tp + fn),
  };
}

export function characterErrorRate(hypothesis: string, reference: string): number {
  const a = hypothesis.trim();
  const b = reference.trim();
  if (b.length === 0) return a.length === 0 ? 0 : 1;
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  const curr = new Array<number>(b.length + 1).fill(0);

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        (prev[j] ?? 0) + 1,
        (curr[j - 1] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost,
      );
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j]!;
  }
  return (prev[b.length] ?? 0) / b.length;
}

export function medianAndSlowest(values: number[]): {
  median: number;
  slowest: number;
} {
  if (values.length === 0) return { median: 0, slowest: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1
      ? sorted[mid]!
      : (sorted[mid - 1]! + sorted[mid]!) / 2;
  return { median, slowest: sorted[sorted.length - 1]! };
}
