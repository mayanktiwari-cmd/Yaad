import type { Live } from "./sarvam/lesson";
import { withVisitor, type VisitorSession } from "./visitor-http";

export type Progress = { type: "text"; text: string } | { type: "reset" } | { type: "checking" };
export type AnswerEvent<T> = Progress
  | { type: "done"; result: T }
  | { type: "error"; error: string; code?: string };

// Send the answer while it is being written, then one final event with the
// checked and saved version. Closing the page or pressing Stop ends the model call.
export function answerResponse<T>(
  session: VisitorSession,
  work: (live: Live) => Promise<T>,
  onError: (err: unknown) => { error: string; code?: string },
): Response {
  const stop = new AbortController();
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AnswerEvent<T>) => {
        if (!stop.signal.aborted) controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };
      try {
        const result = await work({
          onText: (text) => send({ type: "text", text }),
          onReset: () => send({ type: "reset" }),
          onWritten: () => send({ type: "checking" }),
          signal: stop.signal,
        });
        send({ type: "done", result });
      } catch (err) {
        if (!stop.signal.aborted) send({ type: "error", ...onError(err) });
      }
      if (!stop.signal.aborted) controller.close();
    },
    cancel() { stop.abort(); },
  });
  // no-transform stops compression from holding pieces back until the end.
  return withVisitor(new Response(body, { headers: {
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "private, no-store, no-transform",
    "x-accel-buffering": "no",
  } }), session);
}
