// Keep the opening and conclusion, sample across the article and include
// sections that contain terms from the current question.
export function readingContext(text: string, question: string) {
  if (text.length <= 18_000) return { sections: [text], partial: false };
  const sections = text.match(/[\s\S]{1,1500}/gu) ?? [];
  const terms = [...new Set(question.toLowerCase().match(/[\p{L}\p{M}\d]{3,}/gu))].slice(0, 24);
  const chosen = new Set<number>();
  for (let i = 0; i <= 6; i++) chosen.add(Math.round(i * (sections.length - 1) / 6));
  const ranked = sections.map((section, index) => {
    const lower = section.toLowerCase();
    return { index, score: terms.filter((word) => lower.includes(word)).length };
  }).sort((a, b) => b.score - a.score);
  for (const { index } of ranked) {
    if (chosen.size >= 12) break;
    chosen.add(index);
  }
  return { sections: [...chosen].sort((a, b) => a - b).map((i) => sections[i]), partial: true };
}
