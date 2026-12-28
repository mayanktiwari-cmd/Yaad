"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isAllowedImageType, MAX_ORIGINAL_BYTES, pageJpeg } from "@/lib/image";
import { PageCamera } from "./PageCamera";
import { PageReader } from "./PageReader";
import type { Language } from "@/lib/languages";

type Photo = { jpeg: Blob; original: Blob; version: number };

function Preview({ photo }: { photo: Blob }) {
  const image = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(photo);
    image.current!.src = url;
    image.current!.scrollIntoView({ block: "start" });
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  // Local preview only. Upload starts when the reader confirms.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={image} alt="Preview of your page" className="preview-img" />;
}

export function PhotoPicker() {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [language, setLanguage] = useState<Language>("en-IN");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [reading, setReading] = useState(false);
  const [camera, setCamera] = useState(false);
  const [fallback, setFallback] = useState(false);
  const gallery = useRef<HTMLInputElement>(null);
  const nativeCamera = useRef<HTMLInputElement>(null);
  const cameraButton = useRef<HTMLButtonElement>(null);

  function preview(jpeg: Blob, original = jpeg) {
    // A replacement must never retry saving the previous photo's extracted text.
    setPhoto(previous => ({ jpeg, original, version: (previous?.version ?? 0) + 1 }));
  }

  const closeCamera = useCallback((failure?: string) => {
    setCamera(false);
    if (failure) {
      setError(failure);
      setFallback(true);
    }
    requestAnimationFrame(() => cameraButton.current?.focus({ preventScroll: true }));
  }, []);

  function takePhoto() {
    setError("");
    if (fallback || !navigator.mediaDevices?.getUserMedia) nativeCamera.current?.click();
    else setCamera(true);
  }

  async function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!isAllowedImageType(file.type)) return setError("Please choose a JPEG or PNG photo.");
    if (file.size > MAX_ORIGINAL_BYTES) return setError("Choose a photo smaller than 15 MB.");
    setError("");
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const jpeg = await pageJpeg(bitmap);
        preview(jpeg, file.size <= 5 * 1024 * 1024 ? file : jpeg);
      } finally {
        bitmap.close();
      }
    } catch {
      setError("Couldn’t open this photo. Try a different JPEG or PNG.");
    } finally {
      setBusy(false);
    }
  }

  return <section className="card photo-picker" aria-label="Add a page photo">
    {camera && <PageCamera onClose={closeCamera} onPhoto={jpeg => {
      preview(jpeg);
      closeCamera();
    }} />}
    <div hidden={camera}>
      <div className="photo-actions">
        <button ref={cameraButton} className="primary-btn" type="button" disabled={busy || reading} onClick={takePhoto}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/></svg>
          {fallback ? "Use device camera" : photo ? "Retake photo" : "Take photo"}
        </button>
        <button className="secondary-btn" type="button" disabled={busy || reading} onClick={() => gallery.current?.click()}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/>
            <circle cx="8" cy="9" r="1.5"/><path d="m4 18 5-5 3 3 5-6 4 5"/></svg>
          Choose from gallery
        </button>
      </div>
      <input ref={nativeCamera} hidden type="file" accept="image/jpeg,image/png" capture="environment" onChange={choosePhoto} />
      <input ref={gallery} hidden id="page-photo" type="file" accept="image/jpeg,image/png" onChange={choosePhoto} />
      {error && <p className="error" role="alert">{error}</p>}
      {busy && <p role="status">Preparing photo…</p>}
      {photo ? <div className="preview-wrap">
        <Preview photo={photo.jpeg} />
      </div> : <p className="hint">Take a picture of your question or pick a JPEG or PNG. You can review it before sending.</p>}
      {photo && <>
        <PageReader key={photo.version} uploadBlob={photo.jpeg} original={photo.original} filename="page.jpg" sourceType="image"
          language={language} onLanguageChange={setLanguage} disabled={busy} onReadingChange={setReading} />
        <p className="hint">Sarvam reads the photo. Yaad saves the text and, when private storage is connected, a copy of the page.</p>
        <button type="button" className="clear-btn" disabled={busy || reading}
          onClick={() => { setPhoto(null); setError(""); }}>Remove photo</button>
      </>}
    </div>
  </section>;
}
