"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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

  const [title, setTitle] = useState("");
  const [header, setHeader] = useState("");
  const [body, setBody] = useState("");
  const [footer, setFooter] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      fetch("/api/notes", { signal: controller.signal }),
      fetch("/api/materials", { signal: controller.signal }),
    ])
      .then(async ([notesRes, matRes]) => {
        const notesData = (await notesRes.json()) as { notes?: NoteItem[]; error?: string };
        const matData = (await matRes.json()) as { materials?: MaterialSummary[] };
        if (!notesRes.ok) throw new Error(notesData.error ?? "Could not load notes.");
        setNotes(notesData.notes ?? []);
        setMaterials(matData.materials ?? []);
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Could not load notes.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: tab === "sticky" ? "sticky" : "notebook",
          materialId: materialId || null,
          title: title.trim(),
          header: tab === "notebook" ? header.trim() : "",
          body: body.trim(),
          footer: tab === "notebook" ? footer.trim() : "",
        }),
      });
      const data = (await res.json()) as { note?: NoteItem; error?: string };
      if (!res.ok || !data.note) throw new Error(data.error ?? "Could not save note.");
      setNotes((prev) => [data.note!, ...prev]);
      setTitle("");
      setHeader("");
      setBody("");
      setFooter("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save note.");
    } finally {
      setSaving(false);
    }
  }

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

      {tab !== "ai" && (
        <form className="card stack" onSubmit={handleCreate}>
          <h2 className="result-title">
            {tab === "sticky" ? "Add a sticky note" : "Add a notebook page"}
          </h2>
          {tab === "sticky" && materials.length > 0 && (
            <div>
              <label className="field-label" htmlFor="sticky-page">
                Link to page (optional)
              </label>
              <select
                id="sticky-page"
                className="text-input"
                value={materialId}
                onChange={(e) => setMaterialId(e.target.value)}
              >
                <option value="">No linked page</option>
                {materials.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="field-label" htmlFor="note-title">
              Title
            </label>
            <input
              id="note-title"
              className="text-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={tab === "sticky" ? "Quick reminder..." : "Chapter summary"}
            />
          </div>
          {tab === "notebook" && (
            <div>
              <label className="field-label" htmlFor="note-header">
                Header (optional)
              </label>
              <input
                id="note-header"
                className="text-input"
                value={header}
                onChange={(e) => setHeader(e.target.value)}
                placeholder="Course / date / source"
              />
            </div>
          )}
          <div>
            <label className="field-label" htmlFor="note-body">
              {tab === "notebook"
                ? "Body (#, ##, ### headings and - bullets supported)"
                : "Sticky note text"}
            </label>
            <textarea
              id="note-body"
              className="text-input"
              rows={tab === "notebook" ? 5 : 3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>
          {tab === "notebook" && (
            <div>
              <label className="field-label" htmlFor="note-footer">
                Footer (optional)
              </label>
              <input
                id="note-footer"
                className="text-input"
                value={footer}
                onChange={(e) => setFooter(e.target.value)}
                placeholder="Key takeaway or next step"
              />
            </div>
          )}
          <button
            type="submit"
            className="action-btn"
            style={{ marginTop: 0 }}
            disabled={saving || !title.trim() || !body.trim()}
          >
            {saving ? "Saving..." : "Save note"}
          </button>
        </form>
      )}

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
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="card">
          <p className="material-snippet">
            {tab === "ai"
              ? "No AI notes yet. Open a page on Read, ask a doubt, and click Still don't get it."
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
