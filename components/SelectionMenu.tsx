"use client";

import { flashcard } from "@/lib/workspace";
import { NotebookPicker } from "./NotebookPicker";
import { addToNotebook, type NotebookTarget } from "@/lib/notebooks";
import { Translate } from "./Translate";
import { Listen } from "./SpeechPlayer";

import { useEffect, useRef, useState } from "react";
import { deriveMaterialTitle } from "@/lib/materials";
import { createNoteSaver } from "@/lib/save-note";
import type { Language } from "@/lib/languages";

type Clip = { text: string; x: number; y: number; source: boolean };

export function SelectionMenu({ materialId, language, onAsk }: {
  materialId: string | null;
  language: Language;
  onAsk: (text: string) => void;
}) {
  const [clip, setClip] = useState<Clip | null>(null);
  const [target, setTarget] = useState<NotebookTarget | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [save] = useState(createNoteSaver);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const update = () => {
      if (busy || menu.current?.contains(document.activeElement)) return;
      const selection = window.getSelection();
      if (!selection?.rangeCount || selection.isCollapsed) return setClip(null);
      const range = selection.getRangeAt(0);
      const node = range.commonAncestorContainer;
      const area = (node instanceof Element ? node : node.parentElement)?.closest<HTMLElement>("[data-selectable]");
      const text = selection.toString().trim();
      if (!area || !text) return setClip(null);
      const box = range.getBoundingClientRect();
      const x = Math.max(10, Math.min(innerWidth - 378, box.left + box.width / 2 - 184));
      const y = box.top > 398 ? box.top - 325 : Math.max(4, Math.min(innerHeight - 230, box.bottom + 10));
      setClip({ text, x, y, source: area.dataset.selectable === "document" });
      setTarget(null);
      setTitle(deriveMaterialTitle(text));
      setStatus("");
    };
    const outside = (e: PointerEvent) => {
      if (!busy && !menu.current?.contains(e.target as Node)) setClip(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setClip(null);
    };
    document.addEventListener("selectionchange", update);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("selectionchange", update);
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", key);
    };
  }, [busy]);

  async function saveClip(kind: "sticky" | "notebook" | "card") {
    if (!clip || busy) return;
    setBusy(true);
    try {
      const section = { title: title.trim() || deriveMaterialTitle(clip.text), body: clip.text };
      if (kind === "card") {
        const front = flashcard(clip.text);
        if (!front) throw new Error("Select a short phrase or sentence.");
        await save({ kind: "sticky", materialId, title: front, header: "Flashcard", body: clip.text });
        setStatus("Flashcard saved in Sticky notes");
      } else if (target) {
        await addToNotebook(target, section);
        setStatus("Added to " + target.title);
      } else {
        await save({ kind, materialId, ...section });
        setStatus(kind === "sticky" ? "Saved to Sticky notes" : "Saved to Notebook");
      }
      setClip(null);
      window.getSelection()?.removeAllRanges();
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn’t save this selection.");
    } finally {
      setBusy(false);
    }
  }

  if (!clip) return status ? (
    <div className="clip-status" role="status">{status}
      <button className="study-btn" onClick={() => setStatus("")}>Dismiss</button>
    </div>
  ) : null;
  const long = clip.text.length > 20_000;
  return (
    <div className="clip-menu" ref={menu} role="group" aria-label="Save selected text"
      style={{ left: clip.x, top: Math.max(6, Math.min(clip.y, innerHeight * .15 - 8)) }}>
      <div className="row-between">
        <label htmlFor="clip-title">Headline</label>
        <button className="study-btn" onClick={() => setClip(null)} aria-label="Close selection">×</button>
      </div>
      <input id="clip-title" className="text-input" value={title} maxLength={160}
        onChange={(e) => setTitle(e.target.value)} />
      <NotebookPicker value={target} onChange={setTarget} disabled={busy} defaultLabel="New note or notebook page" />
      <Translate text={clip.text} source={clip.source ? language : undefined} />
      <div className="clip-buttons" onMouseDown={(e) => { if (!(e.target instanceof HTMLSelectElement)) e.preventDefault(); }}>
        <Listen label="Listen" text={clip.text} language={clip.source ? language : undefined} onStart={() => {
          setClip(null);
          window.getSelection()?.removeAllRanges();
        }} />
        {!target && flashcard(clip.text) && <button disabled={busy} onClick={() => saveClip("card")}>+ Flashcard</button>}
        {!target && <button disabled={busy || long} onClick={() => saveClip("sticky")}>+ Sticky note</button>}
        <button disabled={busy || long} onClick={() => saveClip("notebook")}>{target ? "Add to notebook" : "+ Notebook"}</button>
        {clip.source && <button disabled={busy || clip.text.length > 3000} onClick={() => {
          setClip(null);
          window.getSelection()?.removeAllRanges();
          onAsk(clip.text);
        }}>{materialId ? "Ask" : "Save page and ask"}</button>}
      </div>
      {!target && !flashcard(clip.text) && <small>Select a phrase of 4–160 characters with at least two words for a flashcard.</small>}
      {clip.source && !long && clip.text.length > 3000 && <p>Choose up to 3,000 characters to ask a question.</p>}
      {long && <p role="alert">Select up to 20,000 characters.</p>}
      {status && <p role="alert">{status}</p>}
    </div>
  );
}
