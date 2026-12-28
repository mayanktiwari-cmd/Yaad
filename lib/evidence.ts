// Split a reading into numbered lines. The model points at a line and our code
// supplies the exact text, so a quote can never be reworded.
export function evidenceLines(text: string): string[] {
  return text.split(/\n+|(?<=[.!?।])\s+/u)
    .flatMap((s) => s.trim().match(/.{1,600}(?:\s+|$)|.{1,600}/gu) ?? [])
    .map((s) => s.trim()).filter((s) => s.length >= 8);
}

export const numbered = (lines: string[]) => lines.map((line, i) => `${i + 1}. ${line}`).join("\n");
