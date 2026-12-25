"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MaterialSummary } from "@/lib/materials";
import { ConnectsStrip } from "./ConnectsStrip";
import { PaperSummaryCard } from "./PaperSummaryCard";
import { QuizPanel } from "./QuizPanel";
import { SideChat } from "./SideChat";

export function SavedMaterialView({ id }: { id: string }) {
  const [material, setMaterial] = useState<MaterialSummary | null>(null);
  const [selectedPassage, setSelectedPassage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/materials/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then(async (res) => {
        const data = (await res.json()) as {
          material?: MaterialSummary;
          error?: string;
        };
        if (!res.ok || !data.material) {
          throw new Error(data.error ?? "Could not load this material.");
        }
        setMaterial(data.material);
        const firstPara =
          data.material.extractedText
            .split(/\n{2,}/)
            .map((p) => p.trim())
            .find((p) => p.length > 0) ?? data.material.extractedText.slice(0, 400);
        setSelectedPassage(firstPara);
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
      <div className="card page-narrow">
        <p className="status">Loading saved reading...</p>
      </div>
    );
  }

  if (error || !material) {
    return (
      <div className="card page-narrow">
        <p className="error" role="alert">
          {error ?? "Material not found."}
        </p>
        <Link href="/" className="clear-btn">
          Add a new page
        </Link>
      </div>
    );
  }

  const paragraphs = material.extractedText
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  function captureSelection(fallback: string) {
    const sel = window.getSelection()?.toString().trim();
    setSelectedPassage(sel && sel.length >= 10 ? sel.slice(0, 2800) : fallback);
  }

  return (
    <div className="read-layout">
      <div className="stack">
        <article className="card stack">
          <div>
            <div className="row-between">
              <h2 className="material-title">{material.title}</h2>
              {material.isDemo && <span className="pill">Sample demo</span>}
            </div>
            <p className="material-meta">
              {material.language === "hi-IN" ? "Hindi" : "English"} ·{" "}
              {material.sourceType.toUpperCase()}
              {material.arxivId ? ` (${material.arxivId})` : ""} · Saved{" "}
              {new Date(material.createdAt).toLocaleDateString()}
            </p>
          </div>

          <p className="hint" style={{ marginTop: 0 }}>
            Tap any paragraph or highlight text to ask a doubt beside it.
          </p>

          <div className="prose-col stack">
            {paragraphs.map((para, idx) => (
              <p
                key={idx}
                className={selectedPassage === para ? "para selected" : "para"}
                onClick={() => captureSelection(para)}
              >
                {para}
              </p>
            ))}
          </div>

          <Link href="/" className="clear-btn">
            Add another page or paper
          </Link>
        </article>

        <PaperSummaryCard material={material} onUpdated={setMaterial} />
        <ConnectsStrip materialId={material.id} />
        <QuizPanel materialId={material.id} />
      </div>

      <SideChat
        materialId={material.id}
        selectedPassage={selectedPassage}
        onPassageChange={setSelectedPassage}
        onNoteSaved={() => window.dispatchEvent(new Event("yaad-reviews-changed"))}
      />
    </div>
  );
}
