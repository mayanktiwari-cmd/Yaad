/**
 * Normalizes whitespace and punctuation (including Devanagari danda) so
 * exact-quote checks handle minor OCR/spacing differences reliably.
 */
export function normalizeForQuoteCheck(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u2018\u2019\u201c\u201d'"`]/g, "")
    .replace(/[।॥.,;:!?()[\]{}<>\-–—_/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function quoteExistsInText(quote: string, materialText: string): boolean {
  const normQuote = normalizeForQuoteCheck(quote);
  if (normQuote.length < 8) return false;
  const normText = normalizeForQuoteCheck(materialText);
  return normText.includes(normQuote);
}
