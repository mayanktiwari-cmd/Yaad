"use client";

import { switchTab } from "./tabKeys";

import { NoteTools } from "./NoteTools";
import { CopyToNotebook } from "./NotebookPicker";
import { Translate } from "./Translate";
import { Listen } from "./SpeechPlayer";

import { ManualNoteForm } from "./ManualNoteForm";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { NotePage } from "@/lib/note-page";
import { noteRequest } from "@/lib/note-request";
import { NoteBody } from "./NoteBody";
import type { MaterialOption } from "@/lib/materials";
import type { NoteItem, NoteKind } from "@/lib/notes-db";

export function NotesManager({ initialTab, initialId }: { initialTab: NoteKind; initialId?: string }) {
  const [folder, setFolder] = useState("");
  const [focus, setFocus] = useState(initialId);
  const [folders, setFolders] = useState<string[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [tab, setTab] = useState<NoteKind>(initialTab);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [materials, setMaterials] = useState<MaterialOption[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [libraryError, setLibraryError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const fallback = "Your notes couldn’t load. Try again in a moment.";
    const params = new URLSearchParams({ kind: tab });
    if (folder) params.set("folder", folder);
    if (focus) params.set("id", focus);
    if (cursor) params.set("cursor", cursor);
    noteRequest<NotePage & { folders?: string[] }>(`/api/notes?${params}`, fallback, { signal })
      .then(({ notes, nextCursor, folders }) => {
        if (!Array.isArray(notes)) throw new Error(fallback);
        if (!signal.aborted) {
          setNotes((previous) => cursor ? [...previous, ...notes] : notes);
          if (folders) setFolders(folders);
          setNextCursor(nextCursor);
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
  }, [tab, cursor, retry, folder, focus]);

  useEffect(() => {
    if (tab !== "sticky") return;
    const controller = new AbortController();
    const { signal } = controller;
    noteRequest<{ materials: MaterialOption[] }>("/api/materials?view=titles", "Library unavailable.", { signal })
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

  const filtered = notes.filter(n => n.kind === tab && (!folder || n.folder === folder) && (!focus || focus === n.id));

  return (
    <div className="stack">
      <div className="tabs" role="tablist" onKeyDown={switchTab} aria-label="Notes tabs">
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
            tabIndex={tab === key ? 0 : -1}
            aria-selected={tab === key}
            className={tab === key ? "tab-btn active" : "tab-btn"}
            onClick={() => {
              if (tab === key) return;
              setLoading(true);
              setError(null);
              setCursor(null);
              setNextCursor(null);
              setFocus(undefined);
              setFolder("");
              setNotes([]);
              setEditing(null);
              setTab(key);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "ai" && (
        <div className="card row-between">
          <span>Select a passage in Read, then choose “Still don’t get it” to draft a note.</span>
          <Link className="secondary-btn" href="/read">Go to Read</Link>
        </div>
      )}
      {tab === "sticky" && libraryError && (
        <p role="status">Page links are unavailable. You can still save an unlinked note.</p>
      )}
      {(["sticky", "notebook"] as const).map((kind) => (
        <div key={kind} hidden={kind !== tab}>
          <ManualNoteForm
            tab={kind}
            active={kind === tab}
            loading={loading}
            materials={materials}
            onSaved={(note) => setNotes((prev) => [note, ...prev.filter((n) => n.id !== note.id)])}
          />
        </div>
      ))}

      {loading && !cursor && (
        <div className="card">
          <p className="status">Loading notes...</p>
        </div>
      )}
      {error && !cursor && (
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

      <datalist id="subjects">{folders.map(f => <option key={f}>{f}</option>)}</datalist>
      {focus && <button className="secondary-btn" onClick={() => setFocus(undefined)}>Show all notes</button>}
      {!focus && (folders.length > 0 || folder) && <label>Subject folder
        <select className="text-input" value={folder} onChange={e => {
          setFolder(e.target.value);
          setCursor(null);
          setNotes([]);
          setLoading(true);
        }}>
          <option value="">All subjects</option>
          {folders.map(f => <option key={f}>{f}</option>)}
        </select>
      </label>}
      {filtered.map((n) => editing === n.id && n.kind !== "ai" ? (
        <ManualNoteForm key={n.id} tab={n.kind} edit={n} loading={false} materials={[]}
          onCancel={() => setEditing(null)}
          onSaved={(note) => {
            setNotes((prev) => prev.map((item) => item.id === note.id ? note : item));
            setEditing(null);
          }} />
      ) : (
        <article key={n.id} className="card stack">
          <div className="row-between">
            <h3 className="material-title">{n.title}</h3>
            {n.kind !== "ai" && <button className="secondary-btn" disabled={editing !== null}
              onClick={() => setEditing(n.id)}>Edit</button>}
            {n.materialId && (
              <Link href={`/read?id=${encodeURIComponent(n.materialId)}`} className="inline-link">
                Open source
              </Link>
            )}
          </div>
          {n.header && <p className="material-meta">{n.header}</p>}
          {n.header === "Flashcard" ? <details><summary>Reveal answer</summary><p>{n.body}</p></details>
          : n.kind === "notebook" ? (
            <NoteBody text={n.body} />
          ) : (
            <p className="material-snippet">{n.body}</p>
          )}
          {n.sourceQuote && n.sourceQuote !== n.body && <blockquote className="quote">“{n.sourceQuote}”</blockquote>}
          <Listen label="Listen to note" text={[n.title, n.header, n.body, n.footer].filter(Boolean).join("\n")} />
          <Translate text={[n.title, n.header, n.body, n.footer].filter(Boolean).join("\n")} />
          <NoteTools note={n} onMove={() => {
            setCursor(null);
            setRetry(count => count + 1);
          }} />
          <CopyToNotebook note={n} onSaved={(saved) => {
            if (tab === "notebook") setNotes((prev) => [saved, ...prev.filter((item) => item.id !== saved.id)]);
          }} />
          {n.footer && <p className="hint" style={{ marginTop: 0 }}>{n.footer}</p>}
        </article>
      ))}
      {nextCursor && (
        <div className="stack">
          {error && <p className="error" role="alert">{error}</p>}
          <button type="button" className="secondary-btn" disabled={loading} onClick={() => {
            setLoading(true);
            setError(null);
            if (error) setRetry((count) => count + 1);
            else setCursor(nextCursor);
          }}>
            {loading ? "Loading…" : error ? "Try again" : "Load older notes"}
          </button>
        </div>
      )}
    </div>
  );
}
