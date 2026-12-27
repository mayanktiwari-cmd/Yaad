"use client";

import type { Hit } from "@/lib/workspace";
import { CompareReadings } from "./CompareReadings";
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
  const [selected, setSelected] = useState<string[]>([]);
  const [matches, setMatches] = useState<Hit[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      const url = query.trim()
        ? `/api/workspace?q=${encodeURIComponent(query.trim())}`
        : "/api/materials";
      fetch(url, { signal: controller.signal })
        .then(async (res) => {
          const data = (await res.json()) as {
            matches?: Hit[];
            materials?: MaterialSummary[];
            error?: string;
          };
          if (!res.ok) throw new Error(data.error ?? "Could not load your library.");
          if (controller.signal.aborted) return;
          setMatches(data.matches ?? []);
          setMaterials(data.materials ?? []);
          setError(null);
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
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
          Search across readings, conversations and notes
        </label>
        <input
          id="library-search"
          className="text-input"
          type="search" maxLength={120}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search in your language…"
        />
      </div>

      {!loading && !error && matches.length > 0 && <small role="status">Showing {matches.length} recent matches · up to 40</small>}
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

      {!loading && !error && materials.length === 0 && matches.length === 0 && (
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

      {!loading && !error && matches.map(hit => (
        <Link key={hit.id} className="card material-link" href={
          hit.kind === "chat" || hit.kind === "reading" ? "/read?id=" + hit.material
            : "/notes?kind=" + hit.kind + "&id=" + hit.id
        }>
          <small className="pill">{hit.kind}</small>
          <h2 className="material-title">{hit.title}</h2>
          <p className="material-snippet">{hit.snippet}</p>
        </Link>
      ))}
      {!query.trim() && selected.length > 0 && <CompareReadings key={selected.join()} ids={selected} />}
      {!loading &&
        !error &&
        materials.map((item) => (
          <article className="card stack library-item" key={item.id}>
          <label className="schedule"><input type="checkbox" aria-label={"Compare " + item.title} checked={selected.includes(item.id)}
            disabled={selected.length >= 3 && !selected.includes(item.id)}
            onChange={event => setSelected(event.target.checked
              ? [...selected, item.id] : selected.filter(id => id !== item.id))} />
            {selected.includes(item.id) ? "Reading " + (selected.indexOf(item.id) + 1) : "Select to compare"}
          </label>
          <Link
            href={`/read?id=${encodeURIComponent(item.id)}`}
            className="material-link"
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
          </article>
        ))}
    </div>
  );
}
