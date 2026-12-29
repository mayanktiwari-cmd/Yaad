"use client";

import { useEffect, useState } from "react";
import { pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import { bookPrefix, resumePage } from "@/lib/book";
import { noteRequest } from "@/lib/note-request";
import { BookPage } from "./BookPage";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url,
).toString();

// Passing a File directly to react-pdf reads the entire file into an ArrayBuffer.
// Serve just the byte ranges requested by the parser, including the PDF index.
class LocalRanges extends pdfjs.PDFDataRangeTransport {
  private closed = false;
  private active = 0;
  private pending: [number, number][] = [];
  constructor(private file: File, private fail: () => void) {
    super(file.size, null);
  }

  override requestDataRange(begin: number, end: number) {
    if (this.closed) return;
    if (this.active >= 6) {
      this.pending.push([begin, end]);
      return;
    }
    this.active++;
    this.file.slice(begin, end).arrayBuffer().then(buffer => {
      if (this.closed) return;
      if (buffer.byteLength !== end - begin) return this.fail();
      this.onDataRange(begin, new Uint8Array(buffer));
    }).catch(() => { if (!this.closed) this.fail(); }).finally(() => {
      this.active--;
      const next = this.pending.shift();
      if (next) this.requestDataRange(...next);
    });
  }

  override abort() { this.closed = true; this.pending = []; }
}

type Book = { pdf: pdfjs.PDFDocumentProxy; key?: string; page: number };

async function bookmark(file: File, signal: AbortSignal) {
  const { bookScope } = await noteRequest<{ bookScope: string }>("/api/session", "No bookmark.", { signal });
  if (!bookScope) throw new Error("No workspace.");
  // Hash bounded samples on-device. A name or a PDF-supplied ID alone can collide.
  const sample = new Blob([String(file.size), file.slice(0, 32768), file.slice(-32768)]);
  const digest = await crypto.subtle.digest("SHA-256", await sample.arrayBuffer());
  return bookPrefix(bookScope) + Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
}

export default function LocalBook({ file, close }: { file: File; close: () => void }) {
  const [book, setBook] = useState<Book>();
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(100);
  const [flow, setFlow] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const range = new LocalRanges(file, () => {
      range.abort();
      setError("The file is no longer readable. Close it and choose the PDF again.");
    });
    // Page dictionaries can be scattered throughout a book. Small ranges avoid
    // pulling adjacent page images into memory while PDF.js checks the index.
    const task = pdfjs.getDocument({
      range, disableAutoFetch: true, disableStream: true, rangeChunkSize: 8 * 1024,
      enableXfa: false,
    });
    const key = bookmark(file, AbortSignal.any([signal, AbortSignal.timeout(4000)])).catch(() => undefined);
    task.promise.then(async pdf => {
      let storage = await key;
      if (signal.aborted) return;
      let page = 1;
      try {
        if (storage) page = resumePage(localStorage.getItem(storage), pdf.numPages);
      } catch { storage = undefined; }
      setBook({ pdf, key: storage, page });
    }).catch(err => {
      if (!signal.aborted) setError(err instanceof Error && err.name === "PasswordException"
        ? "Choose an unlocked copy of this book." : "Couldn’t open this file. Choose a readable PDF.");
    });
    return () => {
      controller.abort();
      range.abort();
      void task.destroy().catch(() => console.warn("PDF worker cleanup failed."));
    };
  }, [file]);

  function turn(page: number) {
    if (!book || !Number.isInteger(page) || page < 1 || page > book.pdf.numPages) return;
    let key = book.key;
    try { if (key) localStorage.setItem(key, String(page)); } catch { key = undefined; }
    setBook({ ...book, key, page });
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  return <div className="study-reader local-book">
    <div className="row-between">
      <h1 dir="auto">{file.name}</h1>
      <button onClick={close}>Close book</button>
    </div>
    {error ? <p className="error" role="alert">{error}</p> : !book ? <p role="status">Opening book on this device…</p> : <>
      <div className="book-nav">
        <button aria-label="Previous page" disabled={book.page === 1} onClick={() => turn(book.page - 1)}>‹</button>
        <form key={book.page} onSubmit={event => {
          event.preventDefault();
          turn(Number(new FormData(event.currentTarget).get("page")));
        }}>
          <input aria-label="Page number" type="number" inputMode="numeric" required min={1}
            max={book.pdf.numPages} defaultValue={book.page} name="page" />
          <span aria-live="polite">of {book.pdf.numPages}</span>
          <button>Go</button>
        </form>
        <button aria-label="Next page" disabled={book.page === book.pdf.numPages} onClick={() => turn(book.page + 1)}>›</button>
      </div>
      <progress aria-label="Book progress" value={book.page} max={book.pdf.numPages} />
      {!book.key && <small role="status">Bookmarks are unavailable. Remember your page before closing.</small>}
      <BookPage key={book.page} pdf={book.pdf} page={book.page} filename={file.name}
        storage={book.key} zoom={zoom} setZoom={setZoom} flow={flow} setFlow={setFlow} />
    </>}
  </div>;
}
