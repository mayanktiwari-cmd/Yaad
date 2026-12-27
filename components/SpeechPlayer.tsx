"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { noteRequest } from "@/lib/note-request";
import { speechParts } from "@/lib/speech";

import type { Language } from "@/lib/languages";

type Track = { language?: Language; label: string; parts: string[]; index: number };
type Controls = { listen: (text: string, label: string, language?: Language) => void; stop: () => void };
const Playback = createContext<Controls | null>(null);

export function usePlayback() {
  const controls = useContext(Playback);
  if (!controls) throw new Error("Missing speech player.");
  return controls;
}

export function Listen({ text, label, language, onStart }: { language?: Language; text: string; label: string; onStart?: () => void }) {
  const { listen } = usePlayback();
  return (
    <button type="button" className="voice-button" disabled={!text.trim()} onClick={() => {
      listen(text, label, language);
      onStart?.();
    }}>
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14" />
      </svg>
      {label}
    </button>
  );
}

export function SpeechPlayer({ children }: { children: React.ReactNode }) {
  const audio = useRef<HTMLAudioElement>(null);
  const request = useRef<AbortController | null>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const [state, setState] = useState<"loading" | "playing" | "paused" | "error">("loading");
  const [error, setError] = useState("");
  const [rate, setRate] = useState(1);

  function stop() {
    request.current?.abort();
    audio.current?.pause();
    audio.current?.removeAttribute("src");
    setTrack(null);
    setError("");
  }

  useEffect(() => {
    const element = audio.current;
    return () => {
      request.current?.abort();
      element?.pause();
      element?.removeAttribute("src");
    };
  }, []);

  async function play(element: HTMLAudioElement) {
    const active = request.current;
    try {
      element.playbackRate = rate;
      await element.play();
      if (!active?.signal.aborted) setState("playing");
    } catch (err) {
      if (active?.signal.aborted) return;
      if (err instanceof DOMException && err.name === "NotAllowedError") {
        setState("paused");
      } else {
        setError("Playback failed. Retry this section.");
        setState("error");
      }
    }
  }

  async function load(next: Track) {
    const element = audio.current;
    if (!element || !next.parts[next.index]) return;
    stop();
    const controller = new AbortController();
    request.current = controller;
    setTrack(next);
    setState("loading");
    try {
      const result = await noteRequest<{ audio: string }>("/api/speech", "Couldn’t load speech. Try again.", {
        method: "POST", signal: controller.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: next.parts[next.index], language: next.language }),
      });
      if (controller.signal.aborted) return;
      if (!result.audio) throw new Error("No audio returned. Try again.");
      element.src = "data:audio/wav;base64," + result.audio;
      await play(element);
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err instanceof Error ? err.message : "Speech unavailable.");
      setState("error");
    }
  }

  return (
    <Playback.Provider value={{ stop, listen: (text, label, language) => {
      void load({ label, language, parts: speechParts(text), index: 0 });
    } }}>
      {children}
      <audio ref={audio} onEnded={() => {
        if (track && track.index + 1 < track.parts.length) void load({ ...track, index: track.index + 1 });
        else stop();
      }} />
      {track && <div className="speech-bar" role="region" aria-label="Speech playback">
        <span role="status">{state === "loading" ? "Preparing audio…" : track.label}
          {track.parts.length > 1 && ` · ${track.index + 1} / ${track.parts.length}`}</span>
        <div className="voice-row">
          <button type="button" disabled={state === "loading"} onClick={() => {
            if (state === "error") void load(track);
            else if (state === "playing") { audio.current?.pause(); setState("paused"); }
            else if (audio.current) void play(audio.current);
          }}>{state === "error" ? "Retry" : state === "paused" ? "Resume" : "Pause"}</button>
          <select aria-label="Playback speed" disabled={state === "loading"} value={rate} onChange={(e) => {
            const speed = Number(e.target.value);
            setRate(speed);
            if (audio.current) audio.current.playbackRate = speed;
          }}>
            {[0.75, 1, 1.25, 1.5, 2].map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
          </select>
          <button type="button" onClick={stop}>Stop</button>
        </div>
        {error && <span className="error" role="alert">{error}</span>}
      </div>}
    </Playback.Provider>
  );
}
