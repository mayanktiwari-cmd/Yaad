"use client";

import { WebLesson } from "./WebLesson";
import { QuestionField } from "./QuestionField";
import { VoiceInput } from "./VoiceInput";

import { useEffect, useRef, useState } from "react";
import type { ChatMessageItem } from "@/lib/chat-db";
import type { MaterialSummary } from "@/lib/materials";
import { noteRequest } from "@/lib/note-request";
import { ChatAnswer, DraftAnswer } from "./ChatAnswer";
import { useAnswerStream } from "./useAnswerStream";
import { names, type Language } from "@/lib/languages";
import { AnswerLanguage, useAnswerLanguage } from "./AnswerLanguage";
import { DraftNoteForm } from "./DraftNoteForm";

const prompts = [
  ["Summarise", "Summarise the key ideas in bullet points."],
  ["Teach simply", "Teach me this in simple language, step by step."],
  ["Give an example", "Explain the main idea with an everyday example."],
];

export function ReadingChat({ material, passage, clear }: {
  material: MaterialSummary; passage: string; clear: () => void;
}) {
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [question, setQuestion] = useState("");
  const [web, setWeb] = useState(false);
  const choice = useAnswerLanguage();
  const { language } = choice;
  const [spoken, setSpoken] = useState<Language>();
  const [pending, setPending] = useState("");
  const { draft, stream, stop } = useAnswerStream();
  const asking = useRef(false);
  const [stuck, setStuck] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const latest = useRef<HTMLDivElement>(null);
  const hasTurn = messages.length > 0 || !!pending;
  const url = `/api/materials/${material.id}/chat`;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const fallback = "Couldn’t load earlier messages. Reopen this reading to retry.";
    noteRequest<{ messages: ChatMessageItem[] }>(url, fallback, { signal })
      .then(({ messages }) => {
        if (!Array.isArray(messages)) throw new Error(fallback);
        if (!signal.aborted) setMessages(messages);
      })
      .catch(() => { if (!signal.aborted) setError(fallback); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [url]);

  async function ask(text: string, useWeb = web) {
    const prompt = text.trim();
    if (!prompt || asking.current || loading || speaking || prompt.length > 600) return;
    asking.current = true;
    setPending(prompt);
    setError("");
    setStuck(false);
    requestAnimationFrame(() => latest.current?.scrollIntoView({ block: "start" }));
    const fallback = "Couldn’t answer your question. Please try again.";
    try {
      const data = await stream<{ messages: ChatMessageItem[]; isStuck: boolean }>(url, fallback, {
        passage, question: prompt, web: useWeb, language,
        spoken: text === question ? spoken : undefined,
      }, ({ messages }) => {
        noteRequest(url, "Couldn’t remove the stopped answer. It may reappear when you reopen this reading.", {
          method: "DELETE", headers: { "content-type": "application/json" },
          body: JSON.stringify({ ids: messages.map(({ id }) => id) }),
        }).catch((err: unknown) => setError(err instanceof Error ? err.message : fallback));
      });
      if (!data) return;
      if (useWeb) setWeb(false);
      if (data.messages?.length !== 2) throw new Error(fallback);
      setMessages((prev) => [...prev, ...data.messages].slice(-50));
      setStuck(data.isStuck);
      if (text === question) { setQuestion(""); setSpoken(undefined); }
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
    } finally {
      asking.current = false;
      setPending("");
    }
  }

  return (
    <section className="reading-chat" aria-label="Chat with Yaad">
      {hasTurn && <div className="chat-heading">
        <h2>Ask Yaad</h2>
        {!pending && <a className="inline-link" href="#doubt-input">Ask a question ↓</a>}
      </div>}
      {loading && <p role="status">Loading conversation…</p>}
      {messages.length === 50 && <p className="hint">Showing the latest 50 messages.</p>}
      <div role="log" aria-label="Conversation">
        {messages.map((m, index) => (
          <div key={m.id} className={m.role === "user" ? "question" : "reply"}
            ref={!pending && index === messages.length - 1 ? latest : null}>
            {m.role === "user" ? <>
              {m.passage && <blockquote data-selectable="document">{m.passage}</blockquote>}
              <span data-selectable="question">{m.content}</span>
            </> : <>
              <ChatAnswer text={m.content} web={m.web} locale={m.locale} />
              {m.citedSource && <p className="hint">Earlier reading · {m.citedSource}</p>}
            </>}
          </div>
        ))}
        {pending && <div ref={latest} className="turn">
          <div className="question">{pending}</div>
          <DraftAnswer draft={draft} />
        </div>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <form className="composer" onSubmit={(event) => { event.preventDefault(); void ask(question); }}>
        <div className="chat-heading">
          {!hasTurn && <h2><label htmlFor="doubt-input">Ask Yaad</label></h2>}
          <AnswerLanguage choice={choice} disabled={!!pending || speaking} />
        </div>
        <QuestionField id="doubt-input" label="Ask Yaad" limit={600} value={question}
          placeholder={passage ? "Type a question about this selection…" : "Type your question here…"}
          disabled={!!pending || speaking} onChange={text => {
            setQuestion(text);
            if (!text) setSpoken(undefined);
          }}>
          {passage && <div className="context-chip"><span>{passage}</span>
            <button type="button" className="study-btn" aria-label="Clear selection" onClick={clear}>×</button>
          </div>}
        </QuestionField>
        <div className="row-between">
          <VoiceInput disabled={loading || !!pending} onBusy={setSpeaking}
            onText={(text, code) => {
              setSpoken(code);
              setQuestion((prev) => [prev, text].filter(Boolean).join(" "));
              requestAnimationFrame(() => document.getElementById("doubt-input")?.focus());
            }} />
          {/* Separate keys: a reused element would turn a Stop click into a submit. */}
          {pending && !draft.checking
            ? <button key="stop" type="button" className="send-btn" onClick={stop}>Stop</button>
            : <button key="send" className="send-btn" disabled={loading || !!pending || speaking || !question.trim() || question.length > 600}>
              Send ↑
            </button>}
        </div>
        <label className="web-choice">
          <input type="checkbox" checked={web} disabled={!!pending}
            onChange={(event) => setWeb(event.target.checked)} />
          <span>Include web facts
            <small>{web ? "Only this question goes to Tavily. Avoid private details." : "Web search is off."}</small>
          </span>
        </label>
      </form>
      {!pending && <div className="prompt-list">
        {prompts.map(([title, prompt]) => (
          <button className="study-btn" key={title} disabled={loading || speaking} onClick={() => ask(prompt, false)}>{title}</button>
        ))}
        <button className="study-btn" disabled={loading || speaking}
          onClick={() => ask(language ? "Explain the main points in simple words with an example." : "इसे सरल हिंदी में उदाहरण के साथ समझाइए।", false)}>
          {language ? "Explain in " + names[language] : "हिंदी में समझाएँ"}
        </button>
      </div>}
      {(messages.length > 0 || passage) && <DraftNoteForm materialId={material.id}
        passage={passage || material.extractedText.slice(0, 3000)} stuck={stuck} />}
      <details className="search-more">
        <summary>Search the web for a related question</summary>
        <WebLesson materialId={material.id} choice={choice} />
      </details>
    </section>
  );
}
