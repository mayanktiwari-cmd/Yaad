"use client";

import { useEffect, useRef, useState } from "react";
import { noteRequest } from "@/lib/note-request";
import { saveReading } from "@/lib/open-reading";
import { useRouter } from "next/navigation";

type Language = "en-IN" | "hi-IN";

const POLL_INTERVAL_MS = 2000;
const POLL_MAX_MS = 60_000;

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
      const form = new FormData();
      form.append("file", uploadBlob, filename);
      form.append("language", language);

      const startData = await noteRequest<{ jobId: string }>(
        "/api/pages/read", "Couldn’t start reading. Please try again.",
        { method: "POST", body: form, signal: controller.signal },
      );
      if (!startData.jobId) throw new Error("Couldn’t start reading.");

      const deadline = Date.now() + POLL_MAX_MS;
      setStatusMessage("Reading text with Sarvam Document AI...");

      while (Date.now() < deadline) {
        const pollData = await noteRequest<{
          status: string; text?: string; pageCount?: number; message?: string;
        }>(
          `/api/pages/read/${encodeURIComponent(startData.jobId)}`,
          "Couldn’t check reading progress. Try again.",
          { signal: controller.signal },
        );
        if (pollData.status === "completed" && typeof pollData.text === "string") {
          setExtractedText(pollData.text);
          setPageCount(pollData.pageCount ?? 1);
          await openStudy(pollData.text, pollData.pageCount ?? 1, controller.signal);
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
          disabled={reading || disabled || !!extractedText}
        >
          <option value="en-IN">English</option>
          <option value="hi-IN">Hindi</option>
        </select>
      </div>

      {uploadBlob && (
        <label className="field-label">
          Title (optional)
          <input className="text-input" maxLength={160} value={title} disabled={reading}
            onChange={(event) => setTitle(event.target.value)} placeholder="Use the first line" />
        </label>
      )}
      {uploadBlob && (
        <button
          type="button"
          className="action-btn"
          onClick={handleReadPage}
          disabled={reading || disabled}
        >
          {reading ? "Working…" : extractedText ? "Retry save" : sourceType === "pdf" ? "Read PDF text" : "Read page text"}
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
