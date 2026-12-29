"use client";

import { useEffect, useRef, useState } from "react";
import { Page, type pdfjs } from "react-pdf";
import { pageText, bookTitle } from "@/lib/book";
import { fitDimensions, pageJpeg } from "@/lib/image";
import { speechLanguage, type Language } from "@/lib/languages";
import { isUuid, MAX_TEXT_LENGTH, type MaterialSummary } from "@/lib/materials";
import { noteRequest } from "@/lib/note-request";
import { readUpload } from "@/lib/read-upload";
import { LanguageSelect } from "./LanguageSelect";
import { SelectionMenu } from "./SelectionMenu";
import { StudyTools } from "./SavedMaterialView";
import { Listen, SpeechPlayer } from "./SpeechPlayer";

type Props = {
  filename: string; pdf: pdfjs.PDFDocumentProxy; page: number; storage?: string;
  zoom: number; setZoom: (value: number) => void; flow: boolean; setFlow: (value: boolean) => void;
};

// Render at OCR resolution regardless of phone width or the reader's zoom.
async function scan(pdf: pdfjs.PDFDocumentProxy, page: number, language: Language, signal: AbortSignal) {
  const source = await pdf.getPage(page);
  const base = source.getViewport({ scale: 1 });
  const viewport = source.getViewport({ scale: 1600 / Math.max(base.width, base.height) });
  const canvas = document.createElement("canvas");
  Object.assign(canvas, fitDimensions(viewport.width, viewport.height));
  signal.throwIfAborted();
  await source.render({ canvas, viewport }).promise;
  const jpeg = await pageJpeg(canvas);
  signal.throwIfAborted();
  return (await readUpload(jpeg, "page.jpg", language, signal)).text;
}

export function BookPage({ filename, pdf, page, storage, zoom, setZoom, flow, setFlow }: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [text, setText] = useState<string>();
  const [passage, setPassage] = useState("");
  const [reading, setReading] = useState<MaterialSummary>();
  const [language, setLanguage] = useState<Language>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  const key = storage && storage + "." + page;
  const selected = language ?? reading?.language ?? speechLanguage(text ?? "");
  const content = reading?.extractedText || text;
  const reflow = flow && !!content;

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let current = true;
    pdf.getPage(page).then(async source => {
      const result = await source.getTextContent();
      if (current) setText(pageText(result.items));
    }).catch(() => { if (current) setText(""); });
    return () => { current = false; };
  }, [pdf, page]);

  useEffect(() => () => request.current?.abort(), []);

  async function study(ocr: boolean, selection = "") {
    if (busy || reading) return;
    request.current = new AbortController();
    const { signal } = request.current;
    setBusy(true);
    setError("");
    try {
      let previous: string | null = null;
      try { if (key) previous = localStorage.getItem(key); } catch { previous = null; }
      let material: MaterialSummary | undefined;
      if (previous && isUuid(previous)) {
        const response = await fetch("/api/materials/" + previous, { signal });
        if (response.ok) material = (await response.json()).material;
        else if (response.status !== 404) throw new Error("Couldn’t reopen this saved page. Please retry.");
      }
      if (!material) {
        const extractedText = ocr ? await scan(pdf, page, selected, signal) : text;
        if (!extractedText?.trim()) throw new Error("No readable text found. Try another page.");
        if (extractedText.length > MAX_TEXT_LENGTH) throw new Error("This page has too much text. Try scanning the page.");
        const data = await noteRequest<{ material: MaterialSummary }>("/api/materials", "Couldn’t save the page. Check your library.", {
          method: "POST", signal, headers: { "content-type": "application/json" },
          body: JSON.stringify({ sourceType: "pdf", title: bookTitle(filename, page), language: selected, extractedText, pageCount: 1 }),
        });
        material = data.material;
        try { if (key) localStorage.setItem(key, material.id); }
        catch { setError("Page saved. Reopen it from Library if your browser cannot remember it."); }
      }
      if (signal.aborted) return;
      setPassage(selection);
      setReading(material);
      requestAnimationFrame(() => document.getElementById("doubt-input")?.scrollIntoView({ block: "center" }));
    } catch (err) {
      if (!signal.aborted) setError(err instanceof Error ? err.message : "Couldn’t study this page.");
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }

  return <SpeechPlayer>
    <section className="doc-view" aria-label="Book page">
      <div className="doc-controls">
        <button disabled={!content} aria-pressed={reflow} onClick={() => setFlow(!reflow)}>{reflow ? "Original" : "Text"}</button>
        <div className="doc-group">
          <button aria-label="Zoom out" disabled={zoom <= 75} onClick={() => setZoom(zoom - 25)}>−</button>
          <button aria-label="Reset zoom" onClick={() => setZoom(100)}>{zoom}%</button>
          <button aria-label="Zoom in" disabled={zoom >= 200} onClick={() => setZoom(zoom + 25)}>+</button>
        </div>
        {content && <Listen label="Listen to page" shortLabel="Listen" text={content} language={selected} />}
      </div>
      <div ref={frame} className="doc-scroll" tabIndex={0} data-selectable="document">
        {reflow ? <div className="doc-text" dir="auto" style={{ fontSize: zoom / 100 + "rem" }}><p>{content}</p></div>
          : width > 0 && <Page pdf={pdf} pageNumber={page} width={Math.round(width * zoom / 100)}
            devicePixelRatio={Math.min(2, devicePixelRatio)} renderAnnotationLayer={false}
            loading="Opening page…" error="Couldn’t display this page. Try Text or another page." />}
      </div>
      <div className="doc-help">
        {reading ? <span>Page {page} saved to Library. Select text to ask or take notes.</span> : <>
          <div className="row-between">
            <LanguageSelect label="Page language" value={selected} onChange={setLanguage} disabled={busy} />
            {text && <button className="send-btn" disabled={busy} onClick={() => study(false)}>Study this page</button>}
          </div>
          <p>Study saves the book title and this page’s text. Select text for notes or questions.</p>
          {text !== undefined && <button disabled={busy} onClick={() => study(true)}>
            {text ? "Text unclear? Scan this page" : "Scan this page to study"}
          </button>}
          <small> Scan sends one page image to Sarvam.</small>
          {busy && <p role="status">Preparing page {page}…</p>}
        </>}
        {error && <p role="alert" className="error">{error}</p>}
      </div>
    </section>
    {reading ? <StudyTools initial={reading} passage={passage} />
      : text && !busy && <SelectionMenu materialId={null} language={selected} onAsk={clip => void study(false, clip)} />}
  </SpeechPlayer>;
}
