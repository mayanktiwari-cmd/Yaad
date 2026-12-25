"use client";

import Link from "next/link";
import { useState } from "react";

interface SaveMaterialBoxProps {
  extractedText: string;
  language: "en-IN" | "hi-IN";
}

function suggestTitle(text: string): string {
  const first =
    text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? "";
  return first.length <= 60 ? first : `${first.slice(0, 57).trimEnd()}...`;
}

export function SaveMaterialBox({ extractedText, language }: SaveMaterialBoxProps) {
  const [title, setTitle] = useState(() => suggestTitle(extractedText));
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/materials", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || undefined,
          sourceType: "image",
          language,
          extractedText,
        }),
      });
      const data = (await res.json()) as {
        material?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.material?.id) {
        throw new Error(data.error ?? "Could not save this page.");
      }
      setSavedId(data.material.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this page.");
    } finally {
      setSaving(false);
    }
  }

  if (savedId) {
    return (
      <div className="save-box">
        <p className="success">Saved to your library.</p>
        <p className="hint">
          <Link href={`/library`}>Open Library</Link> or{" "}
          <Link href={`/?id=${encodeURIComponent(savedId)}`}>view saved page</Link>.
        </p>
      </div>
    );
  }

  return (
    <div className="save-box">
      <label className="field-label" htmlFor="material-title">
        Title
      </label>
      <input
        id="material-title"
        className="text-input"
        type="text"
        maxLength={160}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="e.g. Biology chapter 3, page 42"
        disabled={saving}
      />
      <button
        type="button"
        className="action-btn"
        onClick={handleSave}
        disabled={saving}
      >
        {saving ? "Saving..." : "Save to library"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
