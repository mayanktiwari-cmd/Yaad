"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MaterialSummary } from "@/lib/materials";
import { names } from "@/lib/languages";

function makeSnippet(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= 160 ? clean : `${clean.slice(0, 157).trimEnd()}...`;
}

export function LibraryList() {
  const [materials, setMaterials] = useState<MaterialSummary[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      const url = query.trim()
        ? `/api/materials?q=${encodeURIComponent(query.trim())}`
        : "/api/materials";
      fetch(url, { signal: controller.signal })
        .then(async (res) => {
          const data = (await res.json()) as {
            materials?: MaterialSummary[];
            error?: string;
          };
          if (!res.ok) throw new Error(data.error ?? "Could not load your library.");
          if (controller.signal.aborted) return;
          setMaterials(data.materials ?? []);
          setError(null);
        })
        .catch((err: unknown) => {
          if (err instanceof Error && err.name === "AbortError") return;
          setError(err instanceof Error ? err.message : "Could not load library.");
        })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <div className="stack">
      <div className="card">
        <label className="field-label" htmlFor="library-search">
          Search across pages, papers, and notes
        </label>
        <input
          id="library-search"
          className="text-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search in your language…"
        />
      </div>

      {loading && (
        <div className="card">
          <p className="status">Loading your library...</p>
        </div>
      )}

      {!loading && error && (
        <div className="card">
          <p className="error" role="alert">
            {error}
          </p>
        </div>
      )}

      {!loading && !error && materials.length === 0 && (
        <div className="card stack">
          <p className="material-snippet">
            {query.trim()
              ? "No saved material or notes matched that search."
              : "No saved pages yet. Scan a page or import a paper on Read."}
          </p>
          <Link href="/read" className="action-btn">
            Go to Read
          </Link>
        </div>
      )}

      {!loading &&
        !error &&
        materials.map((item) => (
          <Link
            key={item.id}
            href={`/read?id=${encodeURIComponent(item.id)}`}
            className="card material-link"
          >
            <div className="row-between">
              <h2 className="material-title">{item.title}</h2>
              {item.isDemo && <span className="pill">Demo</span>}
            </div>
            <p className="material-meta">
              {names[item.language]} ·{" "}
              {item.sourceType.toUpperCase()} ·{" "}
              {new Date(item.createdAt).toLocaleDateString()}
            </p>
            <p className="material-snippet">{makeSnippet(item.extractedText)}</p>
          </Link>
        ))}
    </div>
  );
}
