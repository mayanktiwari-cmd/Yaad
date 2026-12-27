// Keep the opening, conclusion and an even sample of a long article, plus the
// sections that mention the question. The sample is the same for every question
// about a reading, so it goes first in the prompt and the model can reuse it.
export function readingContext(text: string, question: string) {
  if (text.length <= 18_000) return { sections: [text], matches: [], partial: false };
  const all = text.match(/[\s\S]{1,1500}/gu) ?? [];
  const terms = [...new Set(question.toLowerCase().match(/[\p{L}\p{M}\d]{3,}/gu))].slice(0, 24);
  const sample = new Set<number>();
  for (let i = 0; i <= 6; i++) sample.add(Math.round(i * (all.length - 1) / 6));
  const matches = all.map((section, index) => {
    const lower = section.toLowerCase();
    return { index, score: terms.filter((word) => lower.includes(word)).length };
  }).filter(({ index, score }) => score > 0 && !sample.has(index))
    .sort((a, b) => b.score - a.score).slice(0, 12 - sample.size);
  const pick = (indexes: number[]) => indexes.sort((a, b) => a - b).map((i) => all[i]);
  return { sections: pick([...sample]), matches: pick(matches.map(({ index }) => index)), partial: true };
}
