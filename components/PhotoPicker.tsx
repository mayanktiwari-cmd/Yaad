"use client";

import { useEffect, useRef, useState } from "react";
import {
  fitDimensions,
  formatBytes,
  isAllowedImageType,
  JPEG_QUALITY,
  MAX_ORIGINAL_BYTES,
} from "@/lib/image";
import { PageReader } from "./PageReader";
import type { Language } from "@/lib/languages";

interface PreviewInfo {
  url: string;
  blob: Blob;
  original: Blob;
  originalSize: number;
  resizedSize: number;
  originalDims: string;
  resizedDims: string;
}

async function resizeToJpeg(file: File): Promise<PreviewInfo> {
  const bitmap = await createImageBitmap(file);
  try {
    const target = fitDimensions(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not prepare the image canvas on this device.");
    }
    ctx.drawImage(bitmap, 0, 0, target.width, target.height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error("Could not compress this image."));
        },
        "image/jpeg",
        JPEG_QUALITY,
      );
    });

    return {
      original: file.size <= 5 * 1024 * 1024 ? file : blob,
      url: URL.createObjectURL(blob),
      blob,
      originalSize: file.size,
      resizedSize: blob.size,
      originalDims: `${bitmap.width}×${bitmap.height}`,
      resizedDims: `${target.width}×${target.height}`,
    };
  } finally {
    bitmap.close();
  }
}

export function PhotoPicker() {
  const [preview, setPreview] = useState<PreviewInfo | null>(null);
  const [language, setLanguage] = useState<Language>("en-IN");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Release temporary object URLs so mobile browsers do not leak memory.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview.url);
    };
  }, [preview]);

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setError(null);
    if (!isAllowedImageType(file.type)) {
      setError("Please pick a JPEG or PNG photo.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_ORIGINAL_BYTES) {
      setError("That file is too large (max 15 MB). Please take a smaller photo.");
      event.target.value = "";
      return;
    }

    setBusy(true);
    try {
      setPreview(await resizeToJpeg(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read that photo.");
    } finally {
      setBusy(false);
    }
  }

  function handleClear() {
    setPreview(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <section className="card" aria-label="Add a book page photo">
      <label className="file-label" htmlFor="page-photo">
        {busy ? "Preparing photo..." : preview ? "Choose another photo" : "Take or choose a page photo"}
      </label>
      <input
        ref={inputRef}
        id="page-photo"
        className="file-input"
        type="file"
        accept="image/jpeg,image/png"
        onChange={handleFileChange}
        disabled={busy || reading}
      />
      <p className="hint">
        JPEG or PNG. Reading sends the page to Sarvam and saves the text. With storage connected, your library keeps a private copy, resized for photos over 5 MB.
      </p>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {preview && (
        <div className="preview-wrap">
          {/* Plain img avoids Next.js optimization on local blob: URLs. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview.url}
            alt="Preview of your selected book page"
            className="preview-img"
          />
          <p className="meta">
            Original: {preview.originalDims} ({formatBytes(preview.originalSize)})
            <br />
            Ready to send: {preview.resizedDims} ({formatBytes(preview.resizedSize)})
          </p>
        </div>
      )}

      <PageReader
        key={preview?.url ?? "empty"}
        uploadBlob={preview?.blob ?? null}
        original={preview?.original}
        filename="page.jpg"
        sourceType="image"
        language={language}
        onLanguageChange={setLanguage}
        disabled={busy}
        onReadingChange={setReading}
      />

      {preview && (
        <button
          type="button"
          className="clear-btn"
          onClick={handleClear}
          disabled={reading}
        >
          Remove photo
        </button>
      )}
    </section>
  );
}
