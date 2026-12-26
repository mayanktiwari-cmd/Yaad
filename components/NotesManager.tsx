"use client";

import { ManualNoteForm } from "./ManualNoteForm";
import Link from "next/link";
import { useEffect, useState } from "react";
import { noteRequest } from "@/lib/note-request";
import { parseSafeMarkdown } from "@/lib/markdown-safe";
import type { MaterialSummary } from "@/lib/materials";
import type { NoteItem, NoteKind } from "@/lib/notes-db";

function SafeMarkdownView({ text }: { text: string }) {
  const blocks = parseSafeMarkdown(text);
  return (
    <div className="stack" style={{ gap: "0.45rem" }}>
      {blocks.map((block, idx) => {
        if (block.kind === "h1") return <h3 key={idx} className="md-h1">{block.text}</h3>;
        if (block.kind === "h2") return <h4 key={idx} className="md-h2">{block.text}</h4>;
        if (block.kind === "h3") return <h5 key={idx} className="md-h3">{block.text}</h5>;
        if (block.kind === "ul") {
          return (
            <ul key={idx} className="md-list">
              {block.items.map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          );
        }
        return <p key={idx} className="md-p">{block.text}</p>;
      })}
    </div>
  );
}

export function NotesManager() {
  const [tab, setTab] = useState<NoteKind>("ai");
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [materials, setMaterials] = useState<MaterialSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [libraryError, setLibraryError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const fallback = "Your notes couldn’t load. Try again in a moment.";
    noteRequest<{ notes: NoteItem[] }>("/api/notes", fallback, { signal })
      .then(({ notes }) => {
        if (!Array.isArray(notes)) throw new Error(fallback);
        if (!signal.aborted) {
          setNotes(notes);
          setError(null);
        }
      })
      .catch(() => {
        if (!signal.aborted) setError(fallback);
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    if (tab !== "sticky") return;
    const controller = new AbortController();
    const { signal } = controller;
    noteRequest<{ materials: MaterialSummary[] }>("/api/materials", "Library unavailable.", { signal })
      .then(({ materials }) => {
        if (!Array.isArray(materials)) throw new Error("Missing materials.");
        if (!signal.aborted) {
          setMaterials(materials);
          setLibraryError(false);
        }
      })
      .catch(() => {
        if (!signal.aborted) setLibraryError(true);
      });
    return () => controller.abort();
  }, [tab, retry]);

  const filtered = notes.filter((n) => n.kind === tab);

  return (
    <div className="stack">
      <div className="tabs" role="tablist" aria-label="Notes tabs">
        {(
          [
            ["ai", "AI notes"],
            ["sticky", "Sticky notes"],
            ["notebook", "Notebook"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={tab === key ? "tab-btn active" : "tab-btn"}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "ai" && (
        <div className="card row-between">
          <span>Select a passage in Read, then choose “Still don’t get it” to draft a note.</span>
          <Link className="secondary-btn" href="/">Go to Read</Link>
        </div>
      )}
      {tab === "sticky" && libraryError && (
        <p role="status">Page links are unavailable. You can still save an unlinked note.</p>
      )}
      {(["sticky", "notebook"] as const).map((kind) => (
        <div key={kind} hidden={kind !== tab}>
          <ManualNoteForm
            tab={kind}
            loading={loading}
            materials={materials}
            onSaved={(note) => setNotes((prev) => [note, ...prev])}
          />
        </div>
      ))}

      {loading && (
        <div className="card">
          <p className="status">Loading notes...</p>
        </div>
      )}
      {error && (
        <div className="card">
          <p className="error" role="alert">
            {error}
          </p>
          <button className="secondary-btn" type="button" onClick={() => {
            setLoading(true);
            setError(null);
            setRetry((count) => count + 1);
          }}>Try again</button>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="card">
          <p className="material-snippet">
            {tab === "ai"
              ? "No AI notes yet."
              : `No ${tab === "sticky" ? "sticky notes" : "notebook pages"} yet.`}
          </p>
        </div>
      )}

      {filtered.map((n) => (
        <article key={n.id} className="card stack">
          <div className="row-between">
            <h3 className="material-title">{n.title}</h3>
            {n.materialId && (
              <Link href={`/?id=${encodeURIComponent(n.materialId)}`} className="inline-link">
                Open source
              </Link>
            )}
          </div>
          {n.header && <p className="material-meta">{n.header}</p>}
          {n.kind === "notebook" ? (
            <SafeMarkdownView text={n.body} />
          ) : (
            <p className="material-snippet">{n.body}</p>
          )}
          {n.sourceQuote && <blockquote className="quote">“{n.sourceQuote}”</blockquote>}
          {n.footer && <p className="hint" style={{ marginTop: 0 }}>{n.footer}</p>}
        </article>
      ))}
    </div>
  );
}
