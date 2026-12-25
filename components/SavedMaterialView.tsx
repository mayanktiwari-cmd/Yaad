"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MaterialSummary } from "@/lib/materials";

export function SavedMaterialView({ id }: { id: string }) {
  const [material, setMaterial] = useState<MaterialSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/materials/${encodeURIComponent(id)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          material?: MaterialSummary;
          error?: string;
        };
        if (!res.ok || !data.material) {
          throw new Error(data.error ?? "Could not load this material.");
        }
        setMaterial(data.material);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load material.");
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [id]);

  if (loading) {
    return (
      <div className="card">
        <p className="status">Loading saved page...</p>
      </div>
    );
  }

  if (error || !material) {
    return (
      <div className="card">
        <p className="error" role="alert">
          {error ?? "Material not found."}
        </p>
        <Link href="/" className="clear-btn">
          Add a new page
        </Link>
      </div>
    );
  }

  const savedOn = new Date(material.createdAt).toLocaleDateString();

  return (
    <article className="card stack">
      <div>
        <h2 className="material-title">{material.title}</h2>
        <p className="material-meta">
          {material.language === "hi-IN" ? "Hindi" : "English"} · Saved {savedOn}
        </p>
      </div>
      <pre className="result-text">{material.extractedText}</pre>
      <Link href="/" className="clear-btn">
        Read another page
      </Link>
    </article>
  );
}
