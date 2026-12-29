"use client";

import { useState } from "react";
import { Page, type pdfjs } from "react-pdf";
import type { Language } from "@/lib/languages";
import { PageReader } from "./PageReader";
import { usePdfWidth } from "./usePdfWidth";

export function ShortPdf({ pdf, file, onSinglePage }: {
  pdf: pdfjs.PDFDocumentProxy; file: File; onSinglePage: () => void;
}) {
  const { frame, width } = usePdfWidth();
  const [language, setLanguage] = useState<Language>("en-IN");
  const [busy, setBusy] = useState(false);
  return <>
    <section className="doc-view short-pdf" aria-label="PDF preview">
      <div ref={frame} className="doc-scroll" tabIndex={0}>
        {width > 0 && Array.from({ length: pdf.numPages }, (_, i) =>
          <Page key={i} pdf={pdf} pageNumber={i + 1} width={width} renderAnnotationLayer={false}
            devicePixelRatio={Math.min(devicePixelRatio, 1000 / width)}
            loading="Opening page…" error={`Couldn’t display page ${i + 1}.`} />)}
      </div>
    </section>
    <div className="study-panel short-study">
      <strong>Study {pdf.numPages === 1 ? "this page" : `all ${pdf.numPages} pages`}</strong>
      <p>Choose <strong>Read PDF text</strong> to send this PDF to Sarvam and save it to your library.</p>
      <PageReader uploadBlob={file} filename="document.pdf" sourceType="pdf" language={language}
        onLanguageChange={setLanguage} disabled={false} onReadingChange={setBusy} />
      <button type="button" disabled={busy} onClick={onSinglePage}>Read page by page on this device</button>
    </div>
  </>;
}
