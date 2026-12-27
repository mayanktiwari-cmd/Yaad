"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { PhotoPicker } from "./PhotoPicker";
import { PageReader } from "./PageReader";
import type { Language } from "@/lib/languages";

type SourceTab = "photo" | "pdf" | "arxiv";

export function SourcePicker({ initial = "photo" }: { initial?: SourceTab }) {
  const router = useRouter();
  const [tab, setTab] = useState<SourceTab>(initial);
  const [uploadNumber, setUploadNumber] = useState(0);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfLang, setPdfLang] = useState<Language>("en-IN");
  const [pdfReading, setPdfReading] = useState(false);

  const [arxivInput, setArxivInput] = useState("");
  const [arxivBusy, setArxivBusy] = useState(false);
  const [arxivError, setArxivError] = useState<string | null>(null);

  const [demoBusy, setDemoBusy] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  function handlePdfChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    setPdfError(null);
    if (!file) {
      setPdfFile(null);
      return;
    }
    if (file.type !== "application/pdf") {
      setPdfError("Please choose a PDF file.");
      e.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPdfError("PDF is too large (max 5 MB, 10 pages).");
      e.target.value = "";
      return;
    }
    setUploadNumber((n) => n + 1);
    setPdfFile(file);
  }

  async function handleArxivImport(e: React.FormEvent) {
    e.preventDefault();
    setArxivBusy(true);
    setArxivError(null);
    try {
      const res = await fetch("/api/arxiv", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: arxivInput }),
      });
      const data = (await res.json()) as {
        material?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.material?.id) {
        throw new Error(data.error ?? "Could not import arXiv paper.");
      }
      router.push(`/read?id=${encodeURIComponent(data.material.id)}`);
    } catch (err) {
      setArxivError(err instanceof Error ? err.message : "Could not import paper.");
      setArxivBusy(false);
    }
  }

  async function handleLoadDemo() {
    setDemoBusy(true);
    setDemoError(null);
    try {
      const res = await fetch("/api/demo", { method: "POST" });
      const data = (await res.json()) as { materialId?: string; error?: string };
      if (!res.ok || !data.materialId) {
        throw new Error(data.error ?? "Could not load sample demo.");
      }
      router.push(`/read?id=${encodeURIComponent(data.materialId)}`);
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : "Could not load demo.");
      setDemoBusy(false);
    }
  }

  return (
    <div className="stack">
      <div className="tabs" role="tablist" aria-label="Material source">
        {(
          [
            ["photo", "Book page"],
            ["pdf", "PDF (max 10p)"],
            ["arxiv", "arXiv paper"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={tab === key ? "tab-btn active" : "tab-btn"}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "photo" && <PhotoPicker />}

      {tab === "pdf" && (
        <section className="card" aria-label="Upload a PDF">
          <label className="file-label" htmlFor="pdf-upload">
            {pdfFile ? `Selected: ${pdfFile.name}` : "Choose a PDF (max 10 pages, 5 MB)"}
          </label>
          <input
            id="pdf-upload"
            className="file-input"
            type="file"
            accept="application/pdf"
            onChange={handlePdfChange}
            disabled={pdfReading}
          />
          <p className="hint">
            Reading sends your PDF to Sarvam and saves the text. With storage connected, your library keeps a private copy.
          </p>
          {pdfError && (
            <p className="error" role="alert">
              {pdfError}
            </p>
          )}
          <PageReader
            key={pdfFile ? uploadNumber : "no-pdf"}
            uploadBlob={pdfFile}
            filename="document.pdf"
            sourceType="pdf"
            language={pdfLang}
            onLanguageChange={setPdfLang}
            disabled={false}
            onReadingChange={setPdfReading}
          />
        </section>
      )}

      {tab === "arxiv" && (
        <form className="card stack" onSubmit={handleArxivImport}>
          <div>
            <label className="field-label" htmlFor="arxiv-id">
              arXiv ID or arxiv.org link
            </label>
            <input
              id="arxiv-id"
              className="text-input"
              type="text"
              value={arxivInput}
              onChange={(e) => setArxivInput(e.target.value)}
              placeholder="e.g. 1706.03762 or https://arxiv.org/abs/1706.03762"
              disabled={arxivBusy}
            />
            <p className="hint">
              We extract only the arXiv ID and fetch metadata safely from export.arxiv.org.
            </p>
          </div>
          <button type="submit" className="action-btn" disabled={arxivBusy || !arxivInput.trim()}>
            {arxivBusy ? "Importing & summarizing..." : "Import arXiv paper"}
          </button>
          {arxivError && (
            <p className="error" role="alert">
              {arxivError}
            </p>
          )}
        </form>
      )}

      <div className="card row-between">
        <div>
          <strong className="small-title">Want to try without a photo?</strong>
          <p className="hint" style={{ marginTop: "0.2rem" }}>
            Sample demo uses our own study text (never copyrighted books).
          </p>
        </div>
        <button
          type="button"
          className="secondary-btn"
          onClick={handleLoadDemo}
          disabled={demoBusy}
        >
          {demoBusy ? "Loading..." : "Load sample demo"}
        </button>
      </div>
      {demoError && (
        <p className="error" role="alert">
          {demoError}
        </p>
      )}
    </div>
  );
}
