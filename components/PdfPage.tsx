"use client";

import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";

pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url,
).toString();

export default function PdfPage({ src, page, width, onReady, onCount }: {
  src: string;
  page: number;
  width: number;
  onReady: () => void;
  onCount: (pages: number) => void;
}) {
  const failure = <p className="error" role="alert">PDF unavailable. Switch to Text to read this document.</p>;
  return (
    <Document file={src} loading="Opening PDF…" error={failure}
      onLoadSuccess={({ numPages }) => onCount(numPages)}>
      <Page onRenderSuccess={onReady} width={width} pageNumber={page} renderAnnotationLayer={false}
        error={failure} devicePixelRatio={Math.min(2, window.devicePixelRatio)} />
    </Document>
  );
}
