"use client";

import { useEffect, useRef, useState } from "react";
import { readUpload } from "@/lib/read-upload";
import { saveReading } from "@/lib/open-reading";
import { useRouter } from "next/navigation";

import type { Language } from "@/lib/languages";
import { LanguageSelect } from "./LanguageSelect";


interface PageReaderProps {
  uploadBlob: Blob | null;
  original?: Blob;
  filename?: string;
  sourceType?: "image" | "pdf";
  language: Language;
  onLanguageChange: (language: Language) => void;
  disabled: boolean;
  onReadingChange: (reading: boolean) => void;
}

export function PageReader({
  uploadBlob,
  original,
  filename = "page.jpg",
  sourceType = "image",
  language,
  onLanguageChange,
  disabled,
  onReadingChange,
}: PageReaderProps) {
  const [reading, setReading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [pageCount, setPageCount] = useState(1);
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function openStudy(text: string, count: number, signal: AbortSignal) {
    if (!uploadBlob) return;
    setStatusMessage("Saving to your library…");
    const id = await saveReading(original ?? uploadBlob, {
      title: title.trim() || undefined, extractedText: text, sourceType, language, pageCount: count,
    }, signal);
    if (!signal.aborted) router.push(`/read?id=${encodeURIComponent(id)}`);
  }

  async function handleReadPage() {
    if (!uploadBlob) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setReading(true);
    onReadingChange(true);
    setError(null);

    setStatusMessage(sourceType === "pdf" ? "Uploading PDF..." : "Uploading photo...");

    try {
      if (extractedText) return await openStudy(extractedText, pageCount, controller.signal);
      setStatusMessage("Reading text with Sarvam Document AI...");
      const { text, count } = await readUpload(uploadBlob, filename, language, controller.signal);
      setExtractedText(text);
      setPageCount(count);
      await openStudy(text, count, controller.signal);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Could not read that file.");
      setStatusMessage(null);
    } finally {
      setReading(false);
      onReadingChange(false);
    }
  }

  return (
    <div className="reader-wrap">
      <div className="row">
        <label className="lang-label" htmlFor="page-language">
          Page language
        </label>
        <LanguageSelect id="page-language" label="Document language" value={language}
          onChange={onLanguageChange} disabled={reading || disabled || !!extractedText} />
      </div>

      {uploadBlob && <details className="upload-title">
        <summary>{title.trim() || "Add a title (optional)"}</summary>
        <input className="text-input" aria-label="Document title" maxLength={160} value={title} disabled={reading}
          onChange={(event) => setTitle(event.target.value)} placeholder="Use the first line" />
      </details>}
      {uploadBlob && (
        <button
          type="button"
          className="action-btn"
          onClick={handleReadPage}
          disabled={reading || disabled}
        >
          {reading ? "Working…" : extractedText ? "Retry save" : sourceType === "pdf" ? "Read PDF text" : "Read photo and ask"}
        </button>
      )}

      {statusMessage && <p className="status">{statusMessage}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {error && extractedText && <pre className="result-text">{extractedText}</pre>}
    </div>
  );
}
