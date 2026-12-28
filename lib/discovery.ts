function terms(text: string) {
  return new Set(text.toLowerCase().match(/[\p{L}\p{M}\p{N}]{4,}/gu));
}

// Rare shared terms count more than words repeated across the entire library.
// The model still decides whether there is a relationship, including across languages.
export function discoveryQuote(text: string, candidates: { title: string; quote: string }[]) {
  const counts = new Map<string, number>();
  for (const { title, quote } of candidates) {
    for (const word of terms(title + " " + quote)) counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  let best = "";
  let highest = -1;
  // Overlap adjacent windows to keep phrases at boundaries intact.
  for (let start = 0; start < text.length; start += 360) {
    const passage = text.slice(start, start + 480).trim();
    if (!passage) continue;
    let score = 0;
    for (const word of terms(passage)) {
      const frequency = counts.get(word);
      if (frequency) score += 1 / frequency;
    }
    if (score > highest) {
      highest = score;
      best = passage;
    }
    if (start + 480 >= text.length) break;
  }
  return best;
}
