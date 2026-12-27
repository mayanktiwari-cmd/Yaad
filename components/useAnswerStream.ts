import { useEffect, useRef, useState } from "react";
import { streamRequest } from "@/lib/note-request";

export type Draft = { text: string; checking: boolean };
const empty: Draft = { text: "", checking: false };

// Collect the pieces of an answer and repaint at most once per screen frame.
export function useAnswerStream() {
  const [draft, setDraft] = useState(empty);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  // Returns null when the student pressed Stop or left the page.
  async function stream<T>(url: string, fallback: string, body: object): Promise<T | null> {
    const controller = new AbortController();
    active.current?.abort();
    active.current = controller;
    let next = empty;
    let frame = 0;
    setDraft(empty);
    try {
      return await streamRequest<T>(url, fallback, {
        method: "POST", signal: controller.signal,
        headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      }, (event) => {
        next = event.type === "text" ? { ...next, text: next.text + event.text }
          : event.type === "reset" ? empty : { ...next, checking: true };
        frame ||= requestAnimationFrame(() => { frame = 0; setDraft(next); });
      });
    } catch (err) {
      if (controller.signal.aborted) return null;
      throw err;
    } finally {
      cancelAnimationFrame(frame);
    }
  }

  return { draft, stream, stop: () => active.current?.abort() };
}
