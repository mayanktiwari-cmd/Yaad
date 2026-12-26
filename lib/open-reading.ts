import { noteRequest } from "./note-request";
import type { MaterialSummary } from "./materials";

// Keep at most one unsynced file for the current tab. Never put file URLs in history.
let latest: { id: string; url: string } | undefined;
export function temporaryOriginal(id: string) {
  return latest?.id === id ? latest.url : undefined;
}

export function clearTemporaryOriginal() {
  if (latest) URL.revokeObjectURL(latest.url);
  latest = undefined;
}

export async function saveReading(
  original: Blob,
  metadata: Pick<MaterialSummary, "sourceType" | "language" | "extractedText" | "pageCount"> & { title?: string },
  signal: AbortSignal,
) {
  const form = new FormData();
  form.append("metadata", JSON.stringify(metadata));
  form.append("original", original, "document");
  const { material } = await noteRequest<{ material: MaterialSummary }>(
    "/api/materials", "Couldn’t save this upload. Check your library before retrying.",
    { method: "POST", body: form, signal },
  );
  if (!material?.id) throw new Error("Couldn’t open your document. Check your library.");
  clearTemporaryOriginal();
  if (!material.originalMime) latest = { id: material.id, url: URL.createObjectURL(original) };
  return material.id;
}
