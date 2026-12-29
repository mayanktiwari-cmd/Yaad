const counts = ["one", "two", "three", "four", "five"];
const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });

// Apply only to explicit requests for brief prose. Never slice a comparison table
// or a code block just because the student mentioned a number of sentences.
export function sentenceLimit(question: string) {
  const match = question.match(/\b(?:in|only|just|exactly|at most|no more than)\s+(one|two|three|four|five|[1-5])\s+sentences?\b/i);
  return match ? Number(match[1]) || counts.indexOf(match[1].toLowerCase()) + 1 : undefined;
}

export function limitProse(text: string, limit: number) {
  if (/^\s*(?:\||```)/m.test(text)) return text;
  let remaining = limit;
  for (const { index } of segmenter.segment(text)) {
    if (remaining-- === 0) return text.slice(0, index).trimEnd();
  }
  return text;
}
