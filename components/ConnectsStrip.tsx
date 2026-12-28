"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ConnectionView } from "@/lib/links-db";

export function ConnectsStrip({ materialId, automatic }: { materialId: string; automatic: boolean }) {
  const [links, setLinks] = useState<ConnectionView[]>([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState(automatic);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    // Delay one task so a discarded Strict Mode mount never claims a paid check.
    const timer = setTimeout(() => {
      fetch(`/api/materials/${encodeURIComponent(materialId)}/links${automatic ? "?auto=1" : ""}`, {
        method: automatic ? "POST" : "GET",
        signal: controller.signal,
      })
        .then(async (res) => {
          const data = (await res.json()) as { links?: ConnectionView[]; error?: string };
          if (!res.ok) throw new Error(data.error ?? "Could not load connections.");
          if (!controller.signal.aborted) setLinks(data.links ?? []);
        })
        .catch((err: unknown) => {
          if (err instanceof Error && err.name === "AbortError") return;
          setError(err instanceof Error ? err.message : "Could not load connections.");
        })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [materialId, automatic]);

  async function handleFindLinks() {
    setChecking(true);
    setError(null);
    try {
      const res = await fetch(`/api/materials/${encodeURIComponent(materialId)}/links`, {
        method: "POST",
      });
      const data = (await res.json()) as { links?: ConnectionView[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not find past links.");
      setLinks(data.links ?? []);
      setChecked(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not find past links.");
    } finally {
      setChecking(false);
    }
  }

  async function handleFeedback(linkId: string, feedback: "useful" | "not_related") {
    try {
      const res = await fetch(`/api/links/${encodeURIComponent(linkId)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ feedback }),
      });
      if (!res.ok) throw new Error("Feedback unavailable.");
      setLinks((prev) =>
        prev.map((l) => (l.id === linkId ? { ...l, feedback } : l)),
      );
    } catch {
      setError("Could not save feedback.");
    }
  }

  return (
    <section className="connections stack" aria-label="Connects to past reading">
      <div className="row-between">
        <div>
          <h2 className="result-title">Related readings</h2>
          <p className="hint" style={{ marginTop: "0.2rem" }}>
            {loading && automatic ? "Looking for related readings…" : links.length
              ? "From your earlier readings and study notes" : "Find links to other pages in your library."}
          </p>
        </div>
        {!links.length && <button
          type="button"
          className="secondary-btn"
          onClick={handleFindLinks}
          disabled={checking || loading}
        >
          {checking ? "Checking…" : "Find connections"}
        </button>}
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {!error && !loading && links.length === 0 && checked && (
        <p className="material-snippet" role="status">No strong matches yet. Try adding another reading.</p>
      )}

      {links.map((link) => (
        <div key={link.id} className="subcard stack">
          <div className="row-between">
            <Link href={`/read?id=${encodeURIComponent(link.targetMaterialId)}`} className="inline-link">
              {link.targetTitle}
            </Link>
            <span className="pill">{Math.round(link.probability * 100)}%</span>
          </div>
          {link.needsReview && <Link className="inline-link" href={`/read?id=${link.targetMaterialId}#teach`}>
            You missed an idea in this reading · Practise again
          </Link>}
          <p className="material-snippet">{link.reason}</p>
          <blockquote className="quote">New: “{link.sourceQuote}”</blockquote>
          <blockquote className="quote">Past: “{link.targetQuote}”</blockquote>
          <div className="btn-row">
            <button
              type="button"
              className={link.feedback === "useful" ? "chip-btn active" : "chip-btn"}
              onClick={() => handleFeedback(link.id, "useful")}
            >
              Useful
            </button>
            <button
              type="button"
              className={link.feedback === "not_related" ? "chip-btn active" : "chip-btn"}
              onClick={() => handleFeedback(link.id, "not_related")}
            >
              Not related
            </button>
          </div>
        </div>
      ))}
    </section>
  );
}
