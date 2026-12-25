"use client";

import { useEffect, useRef, useState } from "react";
import { SaveMaterialBox } from "./SaveMaterialBox";

type Language = "en-IN" | "hi-IN";

const POLL_INTERVAL_MS = 2000;
const POLL_MAX_MS = 60_000;

interface PageReaderProps {
  uploadBlob: Blob | null;
  filename?: string;
  sourceType?: "image" | "pdf";
  language: Language;
  onLanguageChange: (language: Language) => void;
  disabled: boolean;
  onReadingChange: (reading: boolean) => void;
}

export function PageReader({
  uploadBlob,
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
  const [pageCount, setPageCount] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  async function handleReadPage() {
    if (!uploadBlob) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setReading(true);
    onReadingChange(true);
    setError(null);
    setExtractedText(null);
    setStatusMessage(sourceType === "pdf" ? "Uploading PDF..." : "Uploading photo...");

    try {
      const form = new FormData();
      form.append("file", uploadBlob, filename);
      form.append("language", language);

      const startRes = await fetch("/api/pages/read", {
        method: "POST",
        body: form,
        signal: controller.signal,
      });
      const startData = (await startRes.json()) as { jobId?: string; error?: string };
      if (!startRes.ok || !startData.jobId) {
        throw new Error(startData.error ?? "Could not start reading.");
      }

      const deadline = Date.now() + POLL_MAX_MS;
      setStatusMessage("Reading text with Sarvam Document AI...");

      while (Date.now() < deadline) {
        const pollRes = await fetch(
          `/api/pages/read/${encodeURIComponent(startData.jobId)}`,
          { signal: controller.signal },
        );
        const pollData = (await pollRes.json()) as {
          status?: string;
          text?: string;
          pageCount?: number;
          message?: string;
          error?: string;
        };
        if (!pollRes.ok) {
          throw new Error(pollData.error ?? "Error while checking reading progress.");
        }
        if (pollData.status === "completed" && typeof pollData.text === "string") {
          setExtractedText(pollData.text);
          setPageCount(pollData.pageCount ?? 1);
          setStatusMessage(null);
          return;
        }
        if (pollData.status === "unreadable" || pollData.status === "failed") {
          throw new Error(pollData.message ?? "Could not read text from this file.");
        }
        await new Promise<void>((resolve, reject) => {
          const timer = setTimeout(resolve, POLL_INTERVAL_MS);
          controller.signal.addEventListener(
            "abort",
            () => {
              clearTimeout(timer);
              reject(new DOMException("Aborted", "AbortError"));
            },
            { once: true },
          );
        });
      }

      throw new Error("Reading took too long (over 60 seconds). Please try again.");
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
          Language
        </label>
        <select
          id="page-language"
          className="lang-select"
          value={language}
          onChange={(e) => onLanguageChange(e.target.value as Language)}
          disabled={reading || disabled}
        >
          <option value="en-IN">English</option>
          <option value="hi-IN">Hindi</option>
        </select>
      </div>

      {uploadBlob && (
        <button
          type="button"
          className="action-btn"
          onClick={handleReadPage}
          disabled={reading || disabled}
        >
          {reading ? "Reading..." : sourceType === "pdf" ? "Read PDF text" : "Read page text"}
        </button>
      )}

      {statusMessage && <p className="status">{statusMessage}</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {extractedText !== null && (
        <div className="result-box" aria-label="Extracted text">
          <h2 className="result-title">Extracted text</h2>
          <pre className="result-text">{extractedText}</pre>
          <SaveMaterialBox
            key={extractedText.slice(0, 64)}
            extractedText={extractedText}
            language={language}
            sourceType={sourceType}
            pageCount={pageCount}
          />
        </div>
      )}
    </div>
  );
}
