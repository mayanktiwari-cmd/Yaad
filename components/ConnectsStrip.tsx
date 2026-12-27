"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ConnectionView } from "@/lib/links-db";

export function ConnectsStrip({ materialId }: { materialId: string }) {
  const [links, setLinks] = useState<ConnectionView[]>([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/materials/${encodeURIComponent(materialId)}/links`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json()) as { links?: ConnectionView[]; error?: string };
        if (!res.ok) throw new Error(data.error ?? "Could not load connections.");
        setLinks(data.links ?? []);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load connections.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [materialId]);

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
      if (!res.ok) return;
      setLinks((prev) =>
        prev.map((l) => (l.id === linkId ? { ...l, feedback } : l)),
      );
    } catch {
      setError("Could not save feedback.");
    }
  }

  return (
    <section className="card stack" aria-label="Connects to past reading">
      <div className="row-between">
        <div>
          <h2 className="result-title">Connects to</h2>
          <p className="hint" style={{ marginTop: "0.2rem" }}>
            Links from your last 100 past ideas (via Sarvam Prism).
          </p>
        </div>
        <button
          type="button"
          className="secondary-btn"
          onClick={handleFindLinks}
          disabled={checking || loading}
        >
          {checking ? "Checking..." : links.length > 0 ? "Refresh links" : "Find connections"}
        </button>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {!loading && links.length === 0 && (
        <p className="material-snippet">
          No strong links yet. Save another page or click Find connections once you have past ideas.
        </p>
      )}

      {links.map((link) => (
        <div key={link.id} className="subcard stack">
          <div className="row-between">
            <Link href={`/read?id=${encodeURIComponent(link.targetMaterialId)}`} className="inline-link">
              {link.targetTitle}
            </Link>
            <span className="pill">{Math.round(link.probability * 100)}%</span>
          </div>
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
