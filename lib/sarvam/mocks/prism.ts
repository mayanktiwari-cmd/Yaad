import type { GradeResult } from "../grade";
import type { IdeaChoiceResult } from "../prism";

export function mockStuckCheck(message: string): { isStuck: boolean; probability: number } {
  const lower = message.toLowerCase();
  const stuck =
    lower.includes("don't get") ||
    lower.includes("confused") ||
    lower.includes("didn't understand") ||
    lower.includes("samajh") ||
    lower.includes("explain again");
  return { isStuck: stuck, probability: stuck ? 0.88 : 0.14 };
}

export function mockGradeAnswer(
  userAnswer: string,
  referenceAnswer: string,
  threshold: number,
  keyPoints: string[],
): GradeResult {
  const clean = userAnswer.trim().toLowerCase();
  const points: GradeResult["points"] = keyPoints.map((text) => ({
    text, result: text.toLowerCase().split(/\W+/).some((word) => word.length > 4 && clean.includes(word)) ? "covered" : "missed",
  }));
  if (clean.includes("ignore") || clean.includes("give me 3")) {
    return {
      score: 0,
      topProbability: 0.94,
      isNotSure: false,
      points: keyPoints.map((text) => ({ text, result: "missed" })),
    };
  }
  const refWords = new Set(
    referenceAnswer
      .toLowerCase()
      .split(/\W+/)
      .filter((w) => w.length > 3),
  );
  const hits = [...refWords].filter((w) => clean.includes(w)).length;
  const ratio = refWords.size > 0 ? hits / refWords.size : 0;
  const score = ratio >= 0.45 ? 3 : ratio >= 0.2 ? 2 : ratio > 0 ? 1 : 0;
  const topProb = ratio >= 0.2 && ratio < 0.35 ? Math.max(0.4, threshold - 0.1) : 0.82;
  return {
    score,
    topProbability: topProb,
    isNotSure: topProb < threshold,
    points,
  };
}

export function mockMatchIdea(
  candidates: Array<{ id: string; label: string }>,
): IdeaChoiceResult {
  const first = candidates[0];
  if (!first) {
    return { choice: "none", topProbability: 0.9, probabilities: { none: 0.9 } };
  }
  return {
    choice: first.id,
    topProbability: 0.72,
    probabilities: { [first.id]: 0.72, none: 0.28 },
  };
}
