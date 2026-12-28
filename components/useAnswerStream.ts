import { useEffect, useRef, useState } from "react";
import { streamRequest } from "@/lib/note-request";

export type Draft = { text: string; checking: boolean };
const empty: Draft = { text: "", checking: false };

// Collect the pieces of an answer and repaint at most once per screen frame.
export function useAnswerStream() {
  const [draft, setDraft] = useState(empty);
  const active = useRef<AbortController | null>(null);
  const halt = useRef<() => void>(() => undefined);
  useEffect(() => () => active.current?.abort(), []);

  // Returns null when the student pressed Stop or left the page. Amplify does not
  // tell the server that a browser has gone, so an answer that gets saved still
  // finishes there. Pass undo to remove it once it arrives.
  async function stream<T>(url: string, fallback: string, body: object, undo?: (result: T) => void): Promise<T | null> {
    const controller = new AbortController();
    active.current = controller;
    let next = empty;
    let frame = 0;
    let stopped = false;
    const halted = new Promise<null>((resolve) => {
      halt.current = () => {
        stopped = true;
        if (!undo) controller.abort();
        resolve(null);
      };
    });
    setDraft(empty);
    const answer = streamRequest<T>(url, fallback, {
      method: "POST", signal: controller.signal,
      headers: { "content-type": "application/json" }, body: JSON.stringify(body),
    }, (event) => {
      if (stopped) return;
      next = event.type === "text" ? { ...next, text: next.text + event.text }
        : event.type === "reset" ? empty : { ...next, checking: true };
      frame ||= requestAnimationFrame(() => { frame = 0; setDraft(next); });
    });
    // A stopped answer that then fails left nothing to undo.
    answer.then((result) => { if (stopped) undo?.(result); }, () => undefined);
    try {
      return await Promise.race([answer, halted]);
    } catch (err) {
      if (controller.signal.aborted) return null;
      throw err;
    } finally {
      cancelAnimationFrame(frame);
    }
  }

  return { draft, stream, stop: () => halt.current() };
}
