"use client";

import type { Position } from "@/lib/positions";
import { useReadingPosition } from "./useReadingPosition";
import { Listen } from "./SpeechPlayer";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { MaterialSummary } from "@/lib/materials";
import { temporaryOriginal } from "@/lib/open-reading";

const PdfPage = dynamic(() => import("./PdfPage"), { ssr: false, loading: () => <p>Opening PDF…</p> });

export function DocumentViewer({ initial, material, expanded, setExpanded }: {
  initial: Position | null | undefined; material: MaterialSummary; expanded: boolean; setExpanded: (value: boolean) => void;
}) {
  const src = material.originalMime ? `/api/materials/${material.id}/original` : temporaryOriginal(material.id);
  const [text, setText] = useState(!src || !!initial?.text_mode);
  const [collapsed, setCollapsed] = useState(false);
  const [zoom, setZoom] = useState(initial?.zoom ?? 100);
  const [page, setPage] = useState(initial?.page ?? 1);
  const [pages, setPages] = useState(material.pageCount);
  const [width, setWidth] = useState(650);
  const [failed, setFailed] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const progress = useReadingPosition(material.id, frame, initial, text, page, zoom);
  const isPdf = material.sourceType === "pdf";

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const resize = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) setWidth(Math.floor(entry.contentRect.width));
    });
    resize.observe(node);
    return () => resize.disconnect();
  }, []);

  useEffect(() => {
    if (!expanded) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setExpanded(false);
    };
    document.addEventListener("keydown", close);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", close);
      document.body.style.overflow = previous;
    };
  }, [expanded, setExpanded]);

  function move(delta: number) {
    setPage((n) => Math.min(pages, Math.max(1, n + delta)));
  }

  return (
    <section className={expanded ? "doc-view is-expanded" : "doc-view"} aria-label="Document">
      <div className="doc-header">
        <div>
          <span className="doc-label">{material.isDemo ? "Sample reading" : isPdf ? "PDF" : material.sourceType === "arxiv" ? "Research paper" : "Book page"}</span>
          <h1>{material.title}</h1>
        </div>
        <Listen label="Listen to reading" text={material.extractedText} language={material.language} />
        {!expanded && <button className="study-btn" aria-expanded={!collapsed}
          onClick={() => setCollapsed(!collapsed)}>{collapsed ? "Show document" : "Collapse"}</button>}
      </div>
      <div hidden={collapsed}>
        <div className="doc-controls">
          {src && <div className="doc-switch">
            <button aria-pressed={!text} onClick={() => setText(false)}>Original</button>
            <button aria-pressed={text} onClick={() => setText(true)}>Text</button>
          </div>}
          {isPdf && !text && <div className="doc-group">
            <button aria-label="Previous page" disabled={page <= 1} onClick={() => move(-1)}>‹</button>
            <span>{page} / {pages}</span>
            <button aria-label="Next page" disabled={page >= pages} onClick={() => move(1)}>›</button>
          </div>}
          <div className="doc-group">
            <button aria-label="Zoom out" disabled={zoom <= 75} onClick={() => setZoom(zoom - 25)}>−</button>
            <button aria-label="Reset zoom" onClick={() => setZoom(100)}>{zoom}%</button>
            <button aria-label="Zoom in" disabled={zoom >= 200} onClick={() => setZoom(zoom + 25)}>+</button>
          </div>
          <button className="study-btn" onClick={() => setExpanded(!expanded)}>{expanded ? "Exit full screen" : "Expand"}</button>
        </div>
        <div ref={frame} className="doc-scroll" tabIndex={0} data-selectable="document">
          {text || !src ? (
            <div className="doc-text" dir="auto" lang={material.language} style={{ fontSize: `${zoom / 100}rem` }}>
              {material.extractedText.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)}
            </div>
          ) : isPdf ? (
            <PdfPage src={src} width={Math.round(width * zoom / 100)} page={page} onReady={progress.ready} onCount={setPages} />
          ) : failed ? (
            <p className="error">The original couldn’t load. Switch to Text to keep reading.</p>
          ) : (
            // Private URLs must go directly to the browser with its session cookie.
            // eslint-disable-next-line @next/next/no-img-element
            <img onLoad={progress.ready} src={src} alt={material.title} className="original-scan" style={{ width: `${zoom}%` }}
              onError={() => setFailed(true)} />
          )}
        </div>
        {progress.failed && <p role="status" className="doc-help">Reading position unavailable. Reload to retry.</p>}
        <p className="doc-help">{src && !material.originalMime && "Only text was saved. The original is temporary in this tab. "}
          {text ? "Select text to ask about it or save it to Notes." : "For scanned pages, switch to Text to select a passage."}</p>
      </div>
    </section>
  );
}
