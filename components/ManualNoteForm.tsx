"use client";

import { NotebookPicker } from "./NotebookPicker";
import { VoiceInput } from "./VoiceInput";
import { addToNotebook, type NotebookTarget } from "@/lib/notebooks";
import { noteRequest } from "@/lib/note-request";
import { useId, useState } from "react";
import { createNoteSaver } from "@/lib/save-note";
import type { NoteItem } from "@/lib/notes-db";
import type { MaterialOption } from "@/lib/materials";

export function ManualNoteForm({ active = true, tab, loading, materials, onSaved, edit, onCancel }: {
  active?: boolean;
  edit?: NoteItem;
  onCancel?: () => void;
  loading: boolean;
  tab: "sticky" | "notebook";
  materials: MaterialOption[];
  onSaved: (note: NoteItem) => void;
}) {
  const id = useId();
  const name = tab === "sticky" ? "sticky note" : "notebook page";
  const [target, setTarget] = useState<NotebookTarget | null>(null);
  const [status, setStatus] = useState("");
  const [revision, setRevision] = useState(0);
  const [saveNote] = useState(createNoteSaver);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState(edit?.title ?? "");
  const [header, setHeader] = useState(edit?.header ?? "");
  const [body, setBody] = useState(edit?.body ?? "");
  const [footer, setFooter] = useState(edit?.footer ?? "");
  const [materialId, setMaterialId] = useState("");
  const [saving, setSaving] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (loading || saving || speaking || !title.trim() || !body.trim()) return;
    setSaving(true);
    setError(null);
    setStatus("");
    try {
      const fields = {
        title: title.trim(),
        header: tab === "notebook" ? header.trim() : "",
        body: body.trim(),
        footer: tab === "notebook" ? footer.trim() : "",
      };
      if (edit) {
        const { note } = await noteRequest<{ note: NoteItem }>(
          `/api/notes/${edit.id}`, "Couldn’t update this note. Please try again.", {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ...fields, updatedAt: edit.updatedAt }),
          },
        );
        if (note?.id !== edit.id) throw new Error("Couldn’t confirm your edit.");
        onSaved(note);
        return;
      }
      const saved = target
        ? await addToNotebook(target, fields)
        : await saveNote({ kind: tab, materialId: materialId || null, ...fields });
      if (saved.kind === tab) onSaved(saved);
      setStatus(target ? "Added to " + saved.title : "Saved " + saved.title);
      setTarget(null);
      setRevision((n) => n + 1);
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
    <form className="card stack" onSubmit={handleSave}>
      <h2 className="result-title">
        {edit ? "Edit" : "Add a"} {name}
      </h2>
      {!edit && active && <NotebookPicker key={revision} value={target} onChange={setTarget} disabled={saving}
        defaultLabel={tab === "sticky" ? "New sticky note" : "New notebook page"} />}
      {!edit && !target && tab === "sticky" && materials.length > 0 && (
        <div>
          <label className="field-label" htmlFor="sticky-page">
            Link to page (optional)
          </label>
          <select
            disabled={saving}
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
        <label className="field-label" htmlFor={id + "-title"}>
          {target ? "Section heading" : "Title"}
        </label>
        <input
          disabled={saving}
          id={id + "-title"}
          className="text-input"
          maxLength={160}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={tab === "sticky" ? "Quick reminder..." : "Chapter summary"}
        />
      </div>
      {tab === "notebook" && (
        <div>
          <label className="field-label" htmlFor={id + "-header"}>
            Header (optional)
          </label>
          <input
            disabled={saving}
            id={id + "-header"}
            className="text-input"
            maxLength={300}
            value={header}
            onChange={(e) => setHeader(e.target.value)}
            placeholder="Course / date / source"
          />
        </div>
      )}
      <div>
        <label className="field-label" htmlFor={id + "-body"}>
          {tab === "notebook"
            ? "Body (#, ##, ### headings and - bullets supported)"
            : "Sticky note text"}
        </label>
        <textarea
          disabled={saving}
          id={id + "-body"}
          className="text-input"
          rows={tab === "notebook" ? 5 : 3}
          maxLength={20000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <VoiceInput disabled={saving} onBusy={setSpeaking} note={{ kind: tab, materialId }}
          onText={(text, _language, heading) => {
            setBody((old) => [old.trimEnd(), text].filter(Boolean).join("\n").slice(0, 20000));
            if (heading) setTitle((old) => old || heading);
          }} />
        <p className="hint">Dictate removes “um” and false starts. Check the text before saving. Audio isn’t stored.</p>
      </div>
      {tab === "notebook" && (
        <div>
          <label className="field-label" htmlFor={id + "-footer"}>
            Footer (optional)
          </label>
          <input
            disabled={saving}
            id={id + "-footer"}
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
        disabled={loading || saving || speaking || !title.trim() || !body.trim()}
      >
        {saving ? "Saving..." : edit ? "Save changes" : target ? "Add to notebook" : "Save note"}
      </button>
      {onCancel && <button type="button" className="secondary-btn" disabled={saving} onClick={onCancel}>Cancel</button>}
      {status && <p className="success" role="status">{status}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}
