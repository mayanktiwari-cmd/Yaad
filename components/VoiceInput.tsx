"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_VOICE_BYTES, RECORD_SECONDS } from "@/lib/speech";
import { noteRequest } from "@/lib/note-request";
import { usePlayback } from "./SpeechPlayer";
import type { Language } from "@/lib/languages";
import { LanguageSelect } from "./LanguageSelect";

type Heard = { transcript: string; language?: Language; title?: string; tidied?: boolean };

// With note set, Sarvam Dictate writes a tidy note. Otherwise Saaras returns the exact words.
export function VoiceInput({ onText, disabled, onBusy, note }: {
  onText: (text: string, language?: Language, title?: string) => void;
  disabled?: boolean; onBusy?: (busy: boolean) => void;
  note?: { kind: "sticky" | "notebook"; materialId?: string };
}) {
  const { stop } = usePlayback();
  const [language, setLanguage] = useState<Language | "">("");
  const [phase, setPhase] = useState<"ready" | "permission" | "recording" | "sending">("ready");
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(RECORD_SECONDS);
  const recording = useRef<MediaRecorder | null>(null);
  const timer = useRef<number>(0);
  const current = useRef<AbortController | null>(null);

  useEffect(() => () => {
    current.current?.abort();
    window.clearInterval(timer.current);
    recording.current?.stream.getTracks().forEach((track) => track.stop());
  }, []);

  function end() {
    window.clearInterval(timer.current);
    if (recording.current?.state === "recording") recording.current.stop();
    recording.current?.stream.getTracks().forEach((track) => track.stop());
    recording.current = null;
  }

  function cancel() {
    current.current?.abort();
    end();
    setPhase("ready");
    onBusy?.(false);
  }

  async function start() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Microphone unavailable. Use a browser with microphone support over HTTPS.");
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    current.current = controller;
    stop();
    onBusy?.(true);
    setPhase("permission");
    try {
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find(
        (type) => MediaRecorder.isTypeSupported(type),
      );
      if (!mimeType) throw new Error("No compatible recorder");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (signal.aborted) { stream.getTracks().forEach((track) => track.stop()); return; }
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, { mimeType });
      } catch (err) {
        stream.getTracks().forEach((track) => track.stop());
        throw err;
      }
      recording.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = (event) => { if (!signal.aborted) chunks.push(event.data); };
      recorder.onerror = () => {
        if (signal.aborted) return;
        cancel();
        setError("Recording stopped unexpectedly. Try again.");
      };
      recorder.onstop = async () => {
        if (signal.aborted) return;
        end();
        setPhase("sending");
        try {
          const file = new Blob(chunks, { type: mimeType.split(";")[0] });
          if (!file.size || file.size > MAX_VOICE_BYTES) throw new Error("Try recording a short sentence.");
          const body = new FormData();
          body.set("file", file, "voice");
          if (language) body.set("language", language);
          if (note) body.set("note", note.kind);
          if (note?.materialId) body.set("material", note.materialId);
          const result = await noteRequest<Heard>(
            "/api/speech", "Couldn’t transcribe audio. Please try again.", { method: "POST", body, signal },
          );
          if (!signal.aborted && result.transcript) {
            onText(result.transcript, result.language, result.title);
            if (result.tidied === false) setError("Dictate couldn’t tidy this clip. These are your exact words.");
          }
        } catch (err) {
          if (!signal.aborted) setError(err instanceof Error ? err.message : "Transcription failed.");
        } finally {
          if (!signal.aborted) cancel();
        }
      };
      recorder.start();
      setPhase("recording");
      setSeconds(RECORD_SECONDS);
      const deadline = Date.now() + RECORD_SECONDS * 1000;
      timer.current = window.setInterval(() => {
        const left = Math.ceil((deadline - Date.now()) / 1000);
        if (left <= 0) end();
        else setSeconds(left);
      }, 250);
    } catch (err) {
      if (signal.aborted) return;
      cancel();
      setError(err instanceof DOMException && err.name === "NotAllowedError"
        ? "Allow microphone access in your browser, then try again."
        : "Couldn’t start the microphone. You can still type.");
    }
  }

  return (
    <div className="voice-row">
      {phase === "ready" && <label className="mic-choice" title="Spoken language"><span>Mic</span>
        <LanguageSelect label="Spoken language" value={language}
          onChange={setLanguage} auto={{ label: "Auto", reset: () => setLanguage("") }} disabled={disabled} />
      </label>}
      {phase === "ready" ? (
        <button className="voice-button" type="button" disabled={disabled} onClick={start}>
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor"
            strokeWidth="1.9" strokeLinecap="round" fill="none">
            <rect x="9" y="2" width="6" height="13" rx="3" />
            <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8" />
          </svg>
          {note ? "Dictate" : "Speak"}
        </button>
      ) : <>
        {phase === "recording" ? (
          <button className="voice-button" type="button" onClick={end}>Stop recording · {seconds}s</button>
        ) : <span role="status">{phase === "permission" ? "Waiting for mic…" : note ? "Writing your note…" : "Transcribing…"}</span>}
        <button type="button" className="voice-button" onClick={cancel}>Cancel</button>
      </>}
      {error && <span className="error" role="alert">{error}</span>}
    </div>
  );
}
