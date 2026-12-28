"use client";

import { createContext, useContext, useEffect, useRef, useState } from "react";
import { noteRequest } from "@/lib/note-request";
import { speechParts } from "@/lib/speech";
import { createSpeechQueue } from "@/lib/speech-queue";
import { localVoice } from "@/lib/device-voice";
import { bulbulLanguages, hasBulbul, names, speechLanguage, type BulbulLanguage, type Language } from "@/lib/languages";
import { LanguageSelect } from "./LanguageSelect";

const PREPARE_SECONDS = 10;

type Track = {
  language: Language; label: string; parts: string[]; index: number;
  translateTo?: BulbulLanguage; remaining?: string[];
};
type Controls = { listen: (text: string, label: string, language: Language) => void; stop: () => void };
const Playback = createContext<Controls | null>(null);

export function usePlayback() {
  const controls = useContext(Playback);
  if (!controls) throw new Error("Missing speech player.");
  return controls;
}

type ListenProps = { language?: Language; text: string; label: string; shortLabel?: string; onStart?: () => void };
export function Listen({ text, label, shortLabel, language, onStart }: ListenProps) {
  const { listen } = usePlayback();
  const [choice, setChoice] = useState<Language>();
  const selected = language ?? choice ?? speechLanguage(text);
  return <div className="voice-row">
    <button type="button" className="voice-button" aria-label={label} disabled={!text.trim()}
      onClick={() => { listen(text, label, selected); onStart?.(); }}>
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" stroke="currentColor"
        strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14" />
      </svg>
      {shortLabel ?? label}
    </button>
    {!language && <LanguageSelect value={selected} onChange={setChoice} label={"Text language for " + label} />}
  </div>;
}

export function SpeechPlayer({ children }: { children: React.ReactNode }) {
  const audio = useRef<HTMLAudioElement>(null);
  const request = useRef<AbortController | null>(null);
  const [queue] = useState(createSpeechQueue);
  const [track, setTrack] = useState<Track | null>(null);
  const [state, setState] = useState<"loading" | "playing" | "paused" | "error" | "translate">("loading");
  const [error, setError] = useState("");
  const [rate, setRate] = useState(1);
  const [target, setTarget] = useState<BulbulLanguage>("en-IN");

  function halt() {
    request.current?.abort();
    audio.current?.pause();
    audio.current?.removeAttribute("src");
    setTrack(null);
    setError("");
  }

  function stop() {
    queue.clear();
    halt();
  }

  // Long sections take about two seconds to generate. Ask just before this one ends.
  function prepareNext(element: HTMLAudioElement) {
    if (!track || !(element.duration - element.currentTime < PREPARE_SECONDS * rate)) return;
    const language = track.translateTo ?? track.language;
    const text = track.translateTo ? track.remaining?.[1] : track.parts[track.index + 1];
    if (text && hasBulbul(language)) queue.prepare(text, language);
  }

  useEffect(() => {
    const element = audio.current;
    return () => {
      queue.clear();
      request.current?.abort();
      element?.pause();
      element?.removeAttribute("src");
    };
  }, [queue]);

  async function play(element: HTMLAudioElement) {
    const active = request.current;
    try {
      element.playbackRate = rate;
      await element.play();
      if (!active?.signal.aborted) setState("playing");
    } catch (err) {
      if (active?.signal.aborted) return;
      if (err instanceof DOMException && err.name === "NotAllowedError") setState("paused");
      else { setError("Playback failed. Retry this section."); setState("error"); }
    }
  }

  function advance(current: Track) {
    if (current.remaining?.length) void load(current);
    else if (current.index + 1 < current.parts.length) void load({ ...current, index: current.index + 1 });
    else stop();
  }

  function playLocal(next: Track, text: string, signal: AbortSignal) {
    const synth = window.speechSynthesis;
    const voice = localVoice(synth?.getVoices() ?? [], next.language);
    if (!voice || !window.SpeechSynthesisUtterance) { setState("translate"); return; }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voice.lang;
    utterance.voice = voice;
    utterance.rate = rate;
    utterance.onend = () => { if (!signal.aborted) advance(next); };
    utterance.onerror = () => { if (!signal.aborted) setState("translate"); };
    signal.addEventListener("abort", () => synth.cancel(), { once: true });
    synth.speak(utterance);
    setState("playing");
  }

  async function load(next: Track) {
    const element = audio.current;
    if (!element || !next.parts[next.index]) return;
    halt();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setTrack(next);
    setState("loading");
    const send = (body: object) => ({ method: "POST", signal,
      headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    try {
      let text = next.parts[next.index];
      const language = next.translateTo ?? next.language;
      if (!hasBulbul(language)) return playLocal(next, text, signal);
      if (next.translateTo) {
        let parts = next.remaining;
        if (!parts?.length) {
          const translated = await noteRequest<{ text: string }>("/api/translate", "Translation unavailable.",
            send({ text, source: next.language, language }));
          if (signal.aborted) return;
          parts = speechParts(translated.text);
        }
        text = parts[0];
        setTrack({ ...next, remaining: parts });
      }
      const speech = await queue.take(text, language, signal);
      if (signal.aborted) return;
      element.src = "data:audio/wav;base64," + speech;
      await play(element);
    } catch (err) {
      if (signal.aborted) return;
      setError(err instanceof Error ? err.message : "Speech unavailable.");
      setState("error");
    }
  }

  const local = track && !track.translateTo && !hasBulbul(track.language);
  return (
    <Playback.Provider value={{ stop, listen: (text, label, language) => {
      queue.clear();
      void load({ label, language, parts: speechParts(text), index: 0 });
    } }}>
      {children}
      <audio ref={audio} onTimeUpdate={(e) => prepareNext(e.currentTarget)} onEnded={() => {
        if (track && !local) advance({ ...track, remaining: track.remaining?.slice(1) });
      }} />
      {track && <div className="speech-bar" role="region" aria-label="Speech playback">
        {state === "translate" ? <>
          <span role="status">No {names[track.language]} voice is available from Bulbul or this device. Listen to a translation instead.</span>
          <LanguageSelect label="Bulbul translation language" options={bulbulLanguages} value={target}
            onChange={(code) => { if (hasBulbul(code)) setTarget(code); }} />
          <button type="button" onClick={() => void load({ ...track, translateTo: target })}>Translate and play</button>
        </> : <>
          <span role="status">{state === "loading" ? "Preparing audio…" : track.label}
            {" · "}{local ? "Device" : "Bulbul"} · {names[track.translateTo ?? track.language]}
            {track.translateTo && " translation"}
            {track.parts.length > 1 && ` · ${track.index + 1} / ${track.parts.length}`}</span>
          <button type="button" disabled={state === "loading"} onClick={() => {
            if (state === "error") void load(track);
            else if (state === "playing") {
              if (local) window.speechSynthesis.pause(); else audio.current?.pause();
              setState("paused");
            } else if (local) { window.speechSynthesis.resume(); setState("playing"); }
            else if (audio.current) void play(audio.current);
          }}>{state === "error" ? "Retry" : state === "paused" ? "Resume" : "Pause"}</button>
          {!local && <select aria-label="Playback speed" disabled={state === "loading"} value={rate} onChange={(e) => {
            const speed = Number(e.target.value);
            setRate(speed);
            if (audio.current) audio.current.playbackRate = speed;
          }}>
            {[0.75, 1, 1.25, 1.5, 2].map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
          </select>}
        </>}
        <button type="button" onClick={stop}>Stop</button>
        {error && <span className="error" role="alert">{error}</span>}
      </div>}
    </Playback.Provider>
  );
}
