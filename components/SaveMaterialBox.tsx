"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

interface SaveMaterialBoxProps {
  extractedText: string;
  language: "en-IN" | "hi-IN";
  sourceType?: "image" | "pdf" | "arxiv";
  pageCount?: number;
}

function suggestTitle(text: string): string {
  const first =
    text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.length > 0) ?? "";
  return first.length <= 60 ? first : `${first.slice(0, 57).trimEnd()}...`;
}

export function SaveMaterialBox({
  extractedText,
  language,
  sourceType = "image",
  pageCount = 1,
}: SaveMaterialBoxProps) {
  const router = useRouter();
  const [title, setTitle] = useState(() => suggestTitle(extractedText));
  const [saving, setSaving] = useState(false);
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
          sourceType,
          language,
          extractedText,
          pageCount,
        }),
      });
      const data = (await res.json()) as {
        material?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.material?.id) {
        throw new Error(data.error ?? "Could not save this reading.");
      }
      router.push(`/?id=${encodeURIComponent(data.material.id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this reading.");
      setSaving(false);
    }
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
        {saving ? "Saving..." : "Save and open study view"}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
