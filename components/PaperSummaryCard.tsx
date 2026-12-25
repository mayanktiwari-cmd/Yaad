"use client";

import { useState } from "react";
import type { MaterialSummary } from "@/lib/materials";

export function PaperSummaryCard({
  material,
  onUpdated,
}: {
  material: MaterialSummary;
  onUpdated: (next: MaterialSummary) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSummarize() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/materials/${encodeURIComponent(material.id)}/summary`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        material?: MaterialSummary;
        error?: string;
      };
      if (!res.ok || !data.material) {
        throw new Error(data.error ?? "Could not generate summary.");
      }
      onUpdated(data.material);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate summary.");
    } finally {
      setBusy(false);
    }
  }

  if (!material.summary) {
    return (
      <section className="card">
        <div className="row-between">
          <div>
            <h2 className="result-title">Paper / reading summary</h2>
            <p className="hint" style={{ marginTop: "0.2rem" }}>
              Problem, method, results, and limitations via Sarvam 105B.
            </p>
          </div>
          <button
            type="button"
            className="secondary-btn"
            onClick={handleSummarize}
            disabled={busy}
          >
            {busy ? "Summarizing..." : "Summarize"}
          </button>
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="card stack" aria-label="Paper summary">
      <div className="row-between">
        <h2 className="result-title">Summary</h2>
        {material.summaryPartial && (
          <span className="pill">Covers part of document</span>
        )}
      </div>
      <dl className="summary-grid">
        <div>
          <dt>Problem</dt>
          <dd>{material.summary.problem}</dd>
        </div>
        <div>
          <dt>Method</dt>
          <dd>{material.summary.method}</dd>
        </div>
        <div>
          <dt>Results</dt>
          <dd>{material.summary.results}</dd>
        </div>
        <div>
          <dt>Limitations</dt>
          <dd>{material.summary.limitations}</dd>
        </div>
      </dl>
    </section>
  );
}
