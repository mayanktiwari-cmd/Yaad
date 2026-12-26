"use client";

import { useState } from "react";
import { noteRequest } from "@/lib/note-request";
import type { NoteItem } from "@/lib/notes-db";
import type { MaterialSummary } from "@/lib/materials";

export function ManualNoteForm({ tab, loading, materials, onSaved }: {
  loading: boolean;
  tab: "sticky" | "notebook";
  materials: MaterialSummary[];
  onSaved: (note: NoteItem) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [header, setHeader] = useState("");
  const [body, setBody] = useState("");
  const [footer, setFooter] = useState("");
  const [materialId, setMaterialId] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (loading || saving || !title.trim() || !body.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const { note } = await noteRequest<{ note: NoteItem }>(
        "/api/notes",
        "Could not confirm the save. Check Notes before retrying.",
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            kind: tab,
            materialId: tab === "sticky" ? materialId || null : null,
            title: title.trim(),
            header: tab === "notebook" ? header.trim() : "",
            body: body.trim(),
            footer: tab === "notebook" ? footer.trim() : "",
          }),
        },
      );
      if (!note?.id) throw new Error("Could not confirm the save. Please reload Notes.");
      onSaved(note);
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

  return (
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
          maxLength={160}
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
            maxLength={300}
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
          maxLength={20000}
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
            maxLength={300}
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
        disabled={loading || saving || !title.trim() || !body.trim()}
      >
        {saving ? "Saving..." : "Save note"}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
