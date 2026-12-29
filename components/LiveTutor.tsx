"use client";

import { useEffect, useRef, useState } from "react";
import type { ConversationAgent } from "@yaad/sarvam-browser";
import { callMessage, liveFailure } from "@/lib/live-errors";
import { noteRequest } from "@/lib/note-request";
import type { VoiceAgent } from "@/lib/sarvam/voice-agent";
import { usePlayback } from "./SpeechPlayer";

type Setup = { agent: VoiceAgent | null; variables?: Record<string, string> };
type Turn = { mine: boolean; text: string };
const CALL_LIMIT_MS = 5 * 60_000;
const hints: Record<string, string> = {
  connecting: "Connecting…", connected: "Connecting…", listening: "Your turn. Speak when ready.", speaking: "Yaad is speaking…",
};

// A spoken interview about the reading. The student's own words go back to
// Teach it back, where they can be edited before Prism checks them.
export function LiveTutor({ materialId, disabled, onBusy, onDone }: {
  materialId: string; disabled: boolean; onBusy: (busy: boolean) => void; onDone: (spoken: string) => void;
}) {
  const { stop: stopPlayback } = usePlayback();
  const [setup, setSetup] = useState<Setup>();
  const [state, setState] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [error, setError] = useState("");
  const call = useRef<{ agent?: ConversationAgent; finish: (discard?: boolean) => void } | null>(null);
  const timer = useRef<number>(0);

  useEffect(() => {
    const controller = new AbortController();
    noteRequest<Setup>("/api/live?material=" + materialId, "Live tutor unavailable.", { signal: controller.signal })
      .then(setSetup)
      .catch((err: unknown) => {
        if (!controller.signal.aborted) setError(err instanceof Error ? err.message : "Live tutor unavailable.");
      });
    return () => {
      controller.abort();
      const active = call.current;
      active?.finish(true);
      void active?.agent?.stop().catch(() => console.warn("Live audio cleanup failed."));
    };
  }, [materialId]);

  // The connection can close late or not at all, so the screen never waits for it.
  function end() {
    const active = call.current;
    active?.finish();
    void active?.agent?.stop().catch(() => console.warn("Live audio cleanup failed."));
  }

  async function start({ agent, variables }: { agent: VoiceAgent; variables?: Record<string, string> }) {
    if (call.current) return;
    setError("");
    setTurns([]);
    setState("connecting");
    onBusy(true);
    stopPlayback();
    const heard: Turn[] = [];
    let finished = false;
    const finish = (discard = false) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer.current);
      call.current = null;
      if (discard) return;
      setState("");
      onBusy(false);
      onDone(heard.filter(({ mine }) => mine).map(({ text }) => text).join(" "));
    };
    call.current = { finish };
    const disconnected = () => {
      if (finished) return;
      setError(liveFailure("connection").error);
      end();
    };
    try {
      const { BrowserAudioInterface, ConversationAgent, InteractionType } = await import("@yaad/sarvam-browser");
      if (finished) return;
      const live = new ConversationAgent({
        apiKey: "", baseUrl: "/api/live/",
        audioInterface: new BrowserAudioInterface(),
        config: {
          ...agent, agent_variables: variables,
          user_identifier: crypto.randomUUID(), user_identifier_type: "custom",
          interaction_type: InteractionType.CALL, input_sample_rate: 16000, output_sample_rate: 16000,
        },
        stateCallback: (next) => { if (!finished) setState(next); },
        transcriptCallback: async ({ role, content }) => {
          if (finished || !content.trim()) return;
          // The docs import Role, but version 0.0.42 of the browser build does not export it.
          heard.push({ mine: String(role) === "user", text: content.trim() });
          setTurns([...heard]);
        },
        telemetryCallback: ({ name }) => {
          if (name === "ws_disconnected") disconnected();
        },
        endCallback: async () => { if (!finished) end(); },
      });
      call.current = { agent: live, finish };
      await live.start();
      // The SDK can finish fetching its address after the user pressed End.
      if (finished) return await live.stop();
      const connected = await live.waitForConnect(10);
      if (finished) return;
      if (!connected) return disconnected();
      timer.current = window.setTimeout(end, CALL_LIMIT_MS);
    } catch (err) {
      if (finished) return;
      end();
      setError(callMessage(err));
    }
  }

  if (error && !setup) return <span className="error" role="alert">{error}</span>;
  if (!setup?.agent) return null;
  const { agent, variables } = setup;
  return <div className="subcard stack">
    <div className="row-between">
      <div>
        <strong>Talk it through live</strong>
        <p>{state ? <span role="status">{hints[state] ?? "Connecting…"}</span>
          : "Yaad asks about this reading aloud. Your words come back here to check. Up to 5 minutes."}</p>
      </div>
      {state
        ? <button key="end" type="button" className="secondary-btn"
          onClick={end}>End call</button>
        : <button key="start" type="button" className="secondary-btn" disabled={disabled}
          onClick={() => void start({ agent, variables })}>Start call</button>}
    </div>
    {turns.length > 0 && <details open={!!state}>
      <summary>Transcript</summary>
      {turns.map(({ mine, text }, i) => <p key={i} dir="auto"><strong>{mine ? "You" : "Yaad"}</strong> {text}</p>)}
    </details>}
    {error && <span className="error" role="alert">{error}</span>}
  </div>;
}
