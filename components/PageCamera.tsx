"use client";

import { useEffect, useRef, useState } from "react";
import { pageJpeg } from "@/lib/image";

export function PageCamera({ onClose, onPhoto }: {
  onClose: (failure?: string) => void;
  onPhoto: (photo: Blob) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    const player = video.current!;
    let stream: MediaStream | undefined;
    let closed = false;

    function release() {
      closed = true;
      stream?.getTracks().forEach(track => track.stop());
      player.srcObject = null;
    }

    function exit() {
      release();
      onClose();
    }
    function hide() {
      if (document.hidden) exit();
    }
    function key(event: KeyboardEvent) {
      if (event.key === "Escape") exit();
    }
    function failed(error?: unknown) {
      if (closed) return;
      release();
      onClose(error instanceof DOMException && error.name === "NotAllowedError"
        ? "Camera access is off. Allow it in your browser or choose a photo from your gallery."
        : "Couldn’t open the camera. Try your device camera or choose a photo from your gallery.");
    }

    async function open() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } },
          audio: false,
        });
        // Permission may arrive after Cancel, a tab switch or navigation.
        if (closed) return release();
        stream.getVideoTracks()[0].onended = failed;
        player.srcObject = stream;
        await player.play();
        if (!closed) setReady(true);
      } catch (err) {
        failed(err);
      }
    }
    void open();
    document.addEventListener("visibilitychange", hide);
    document.addEventListener("keydown", key);
    window.addEventListener("pagehide", exit);
    return () => {
      release();
      document.removeEventListener("visibilitychange", hide);
      document.removeEventListener("keydown", key);
      window.removeEventListener("pagehide", exit);
    };
  }, [onClose]);

  async function capture() {
    const player = video.current;
    if (!ready || !player || capturing) return;
    setCapturing(true);
    try {
      const photo = await pageJpeg(player);
      if (player.srcObject) onPhoto(photo);
    } catch {
      if (player.srcObject) onClose("Couldn’t capture the frame. Try your device camera or choose a photo.");
    }
  }

  return <div className="stack">
    <video ref={video} playsInline muted aria-label="Live camera preview" />
    <span role="status">{ready ? "Fit the whole question in the frame." : "Waiting for camera access…"}</span>
    <div className="row-between">
      <button type="button" className="secondary-btn" onClick={() => onClose()}>Cancel</button>
      <button type="button" className="primary-btn" onClick={capture}
        disabled={!ready || capturing}>Capture photo</button>
    </div>
  </div>;
}
