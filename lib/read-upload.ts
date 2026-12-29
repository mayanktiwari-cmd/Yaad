import type { Language } from "./languages";
import { noteRequest } from "./note-request";

const POLL_INTERVAL_MS = 2000;
const POLL_MAX_MS = 60_000;

export async function readUpload(uploadBlob: Blob, filename: string, language: Language, signal: AbortSignal) {
  const form = new FormData();
  form.append("file", uploadBlob, filename);
  form.append("language", language);

  const startData = await noteRequest<{ jobId: string }>(
    "/api/pages/read", "Couldn’t start reading. Please try again.",
    { method: "POST", body: form, signal },
  );
  if (!startData.jobId) throw new Error("Couldn’t start reading.");

  const deadline = Date.now() + POLL_MAX_MS;

  while (Date.now() < deadline) {
    const pollData = await noteRequest<{
      status: string; text?: string; pageCount?: number; message?: string;
    }>(
      `/api/pages/read/${encodeURIComponent(startData.jobId)}`,
      "Couldn’t check reading progress. Try again.",
      { signal },
    );
    if (pollData.status === "completed" && typeof pollData.text === "string") {
      return { text: pollData.text, count: pollData.pageCount ?? 1 };
    }
    if (pollData.status === "unreadable" || pollData.status === "failed") {
      throw new Error(pollData.message ?? "Could not read text from this file.");
    }
    await new Promise<void>((resolve, reject) => {
      function cancel() {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      }
      const timer = setTimeout(() => {
        signal.removeEventListener("abort", cancel);
        resolve();
      }, POLL_INTERVAL_MS);
      signal.addEventListener("abort", cancel, { once: true });
    });
  }

  throw new Error("Reading took too long (over 60 seconds). Please try again.");
}
