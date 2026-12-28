// Read answers written as "LABEL: value" lines. In JSON mode 105B sometimes pads
// its reply with blank lines until it hits the limit. Plain text does not.
export type Block = (label: string) => string[];

export function labelledBlocks(text: string, labels: readonly string[]): Block[] {
  const blocks: Array<Array<{ label: string; value: string }>> = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^\W*([A-Za-z]+)\W*?:\W?\s*(.*)$/u.exec(line);
    const label = match?.[1].toUpperCase();
    if (match && label && labels.includes(label)) {
      // The first label opens a new block.
      if (label === labels[0]) blocks.push([]);
      blocks.at(-1)?.push({ label, value: match[2].trim() });
    } else {
      const open = blocks.at(-1)?.at(-1);
      if (open && line.trim()) open.value = `${open.value} ${line.trim()}`.trim();
    }
  }
  return blocks.map((block) => (label) =>
    block.filter((entry) => entry.label === label && entry.value).map(({ value }) => value));
}
