export type Row = Record<string, unknown>;

const isLabel = (key: string) => key.startsWith("human");

// Fill rows that have no prediction yet. A failed row stays empty and can be run again.
export async function fillPredictions(rows: Row[], needs: string, run: (row: Row) => Promise<Row>, workers = 3) {
  const waiting = rows.filter((row) => row[needs] === undefined);
  let done = 0;
  let failed = 0;
  await Promise.all(Array.from({ length: workers }, async () => {
    for (let row = waiting.shift(); row; row = waiting.shift()) {
      try {
        const added = await run(row);
        if (Object.keys(added).some(isLabel)) throw new Error("A script may not write human labels.");
        Object.assign(row, added);
        done += 1;
      } catch (err) {
        failed += 1;
        console.error(`${String(row.id)}: ${err instanceof Error ? err.message : "failed"}`);
      }
    }
  }));
  return { done, failed };
}

// Only cases with both a person's label and a prediction can be scored.
export function labelled<T extends Row>(rows: Row[], label: keyof T & string, prediction: keyof T & string): T[] {
  return rows.filter((row) => row[label] !== null && row[label] !== undefined && row[prediction] !== undefined) as T[];
}
