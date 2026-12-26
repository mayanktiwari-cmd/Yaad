"use client";

import { useEffect, useState } from "react";
import { noteRequest } from "@/lib/note-request";
import { addToNotebook, type NotebookTarget } from "@/lib/notebooks";
import type { NoteItem } from "@/lib/notes-db";

type Page = { notebooks: NotebookTarget[]; after: string | null };

export function NotebookPicker({ value, onChange, disabled, defaultLabel, exclude }: {
  value: NotebookTarget | null;
  onChange: (target: NotebookTarget | null) => void;
  disabled: boolean;
  defaultLabel: string;
  exclude?: string;
}) {
  const [items, setItems] = useState<NotebookTarget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load() {
      const list: NotebookTarget[] = [];
      let url = "/api/notes?view=notebooks";
      while (url && !signal.aborted) {
        const page = await noteRequest<Page>(url, "Couldn’t list notebooks.", { signal });
        list.push(...page.notebooks);
        url = page.after ? "/api/notes?view=notebooks&after=" + page.after : "";
      }
      if (!signal.aborted) setItems(list.filter((n) => n.id !== exclude)
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)));
    }
    load().catch(() => { if (!signal.aborted) setError(true); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retry, exclude]);

  return (
    <div className="notebook-picker">
      <label className="field-label">Save to
        <select className="text-input" aria-label="Save to" disabled={disabled || loading}
          value={value?.id ?? ""} onChange={(e) => onChange(items.find((n) => n.id === e.target.value) ?? null)}>
          <option value="">{defaultLabel}</option>
          {items.map((n) => <option key={n.id} value={n.id}>
            {n.title} · {new Date(n.updatedAt).toLocaleDateString()}
          </option>)}
        </select>
      </label>
      {loading && <span role="status">Loading notebooks…</span>}
      {!loading && !items.length && !error && <span>No previous notebooks yet.</span>}
      {error && <span role="alert">Couldn’t load notebooks. </span>}
      {(error || value) && <button type="button" className="secondary-btn" disabled={disabled} onClick={() => {
        onChange(null);
        setError(false);
        setLoading(true);
        setRetry((n) => n + 1);
      }}>Refresh list</button>}
    </div>
  );
}

export function CopyToNotebook({ note, onSaved }: { note: NoteItem; onSaved: (note: NoteItem) => void }) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<NotebookTarget | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  async function save() {
    if (!target || saving) return;
    setSaving(true);
    try {
      const { title, header, body, footer } = note;
      const saved = await addToNotebook(target, { title, header, body, footer });
      onSaved(saved);
      setStatus("Added to " + saved.title);
      setOpen(false);
      setTarget(null);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Couldn’t add the note.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div>
      {open ? <>
        <NotebookPicker value={target} onChange={setTarget} disabled={saving}
          defaultLabel="Choose a notebook" exclude={note.id} />
        <div className="btn-row">
          <button type="button" className="secondary-btn" disabled={saving || !target} onClick={save}>
            {saving ? "Adding…" : "Add copy"}
          </button>
          <button type="button" className="secondary-btn" disabled={saving}
            onClick={() => { setOpen(false); setStatus(""); setTarget(null); }}>Cancel</button>
        </div>
      </> : <button type="button" className="secondary-btn"
        onClick={() => { setOpen(true); setStatus(""); }}>Add to notebook</button>}
      {status && <p role="status">{status}</p>}
    </div>
  );
}
