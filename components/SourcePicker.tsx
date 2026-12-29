"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { switchTab } from "./tabKeys";
import { PhotoPicker } from "./PhotoPicker";

const LocalBook = dynamic(() => import("./LocalBook"), { ssr: false, loading: () => <p>Opening book…</p> });

type SourceTab = "book" | "photo" | "arxiv";

export function SourcePicker({ initial, title, hint }: { initial: SourceTab; title: string; hint: string }) {
  const router = useRouter();
  const chooser = useRef<HTMLInputElement>(null);
  const [book, setBook] = useState<File>();
  const [tab, setTab] = useState<SourceTab>(initial);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [arxivInput, setArxivInput] = useState("");
  const [arxivBusy, setArxivBusy] = useState(false);
  const [arxivError, setArxivError] = useState<string | null>(null);

  const [demoBusy, setDemoBusy] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  function handlePdfChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) {
      setPdfError("Please choose a PDF file.");
      return;
    }
    if (!file.size) return setPdfError("This file is empty. Choose another PDF.");
    setPdfError(null);
    setBook(file);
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

  if (book) return <LocalBook file={book} close={() => setBook(undefined)} />;

  return <>
    <h1 className="page-title">{title}</h1>
    <p className="tagline">{hint}</p>
    <div className="stack">
      <div className="tabs source-tabs" role="tablist" onKeyDown={switchTab} aria-label="Material source">
        {(
          [
            ["book", "Book or PDF"],
            ["photo", "Photo"],
            ["arxiv", "arXiv"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            tabIndex={tab === key ? 0 : -1}
            aria-selected={tab === key}
            className={tab === key ? "tab-btn active" : "tab-btn"}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "book" && <section className="card stack">
        <button className="action-btn" onClick={() => chooser.current?.click()}>Choose a PDF</button>
        <input ref={chooser} type="file" id="pdf-upload" className="file-input" accept=".pdf,application/pdf" onChange={handlePdfChange} />
        <p>Short PDFs open in one scroll. Larger files load page by page on your device.</p>
        <small>Open the same book here to resume. Nothing is uploaded just by opening a file.</small>
        {pdfError && <p className="error" role="alert">{pdfError}</p>}
      </section>}

      {tab === "photo" && <PhotoPicker />}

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

      <div className="row-between">
        <span>No document handy?</span>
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
  </>;
}
