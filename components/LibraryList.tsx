"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MaterialSummary } from "@/lib/materials";

function makeSnippet(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= 160 ? clean : `${clean.slice(0, 157).trimEnd()}...`;
}

export function LibraryList() {
  const [materials, setMaterials] = useState<MaterialSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/materials", { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json()) as {
          materials?: MaterialSummary[];
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error ?? "Could not load your library.");
        }
        setMaterials(data.materials ?? []);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load library.");
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, []);

  if (loading) {
    return (
      <div className="card">
        <p className="status">Loading your library...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="card">
        <p className="error" role="alert">
          {error}
        </p>
      </div>
    );
  }

  if (materials.length === 0) {
    return (
      <div className="card stack">
        <p className="material-snippet">
          No saved pages yet. Scan a book page on Read and save it to your
          library.
        </p>
        <Link href="/" className="action-btn">
          Go to Read
        </Link>
      </div>
    );
  }

  return (
    <div className="stack">
      {materials.map((item) => (
        <Link
          key={item.id}
          href={`/?id=${encodeURIComponent(item.id)}`}
          className="card material-link"
        >
          <h2 className="material-title">{item.title}</h2>
          <p className="material-meta">
            {item.language === "hi-IN" ? "Hindi" : "English"} ·{" "}
            {new Date(item.createdAt).toLocaleDateString()}
          </p>
          <p className="material-snippet">{makeSnippet(item.extractedText)}</p>
        </Link>
      ))}
    </div>
  );
}
