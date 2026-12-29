"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { noteRequest } from "@/lib/note-request";
import type { Recent } from "@/lib/positions";
import { BookArt } from "./BookArt";
import { StudyPlan } from "./StudyPlan";

const modes = [
  ["book", "Book", "Read a full PDF book and resume on the same device.", "M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14"],
  ["research", "Research paper, document or form", "Unpack an arXiv paper or your own document.", "M5 3h10l4 4v14H5zM14 3v5h5M8 12h8M8 16h5"],
  ["pdf", "PDF summariser and learner", "Turn up to ten pages into a lesson and quiz.", "M5 3h14v18H5zM9 7h6M9 11h6M9 15l2 2 4-4"],
  ["topic", "Learn anything", "Study a topic with linked web sources.", "M4 11a8 8 0 1 1 16 0 8 8 0 0 1-16 0zM18 17l4 5M9 14l2-4 4-2-2 4z"],
] as const;

const steps = [
  ["01", "Read any page", "Scan a book, open a PDF or bring a paper. Ask in your language and watch the answer write itself.", "Document AI · Sarvam 105B · Mayura"],
  ["02", "Teach it back", "Close the page and explain it aloud, Hinglish included. See which ideas you covered and which you missed.", "Saaras · Prism · Bulbul"],
  ["03", "Remember it", "Missed ideas return on a spaced schedule. A 24-hour challenge shows what really stayed.", "Prism · spaced revision"],
] as const;

type HistoryResponse = { readings: Recent[]; signedIn: boolean };

export function Home() {
  const router = useRouter();
  const [data, setData] = useState<HistoryResponse>();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = () => noteRequest<HistoryResponse>("/api/positions", "Reading history unavailable.", {
      signal: controller.signal,
    }).then((result) => { setData(result); setFailed(false); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    void load();
    window.addEventListener("yaad-progress", load);
    return () => {
      controller.abort();
      window.removeEventListener("yaad-progress", load);
    };
  }, []);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.add("arrived");
        observer.unobserve(entry.target);
      }
    });
    document.querySelectorAll(".shelf").forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  async function demo() {
    setBusy(true);
    setError("");
    try {
      const { materialId } = await noteRequest<{ materialId: string }>("/api/demo", "Couldn’t open the sample.", { method: "POST" });
      router.push("/read?id=" + encodeURIComponent(materialId));
    } catch {
      setBusy(false);
      setError("Couldn’t open the sample. Please try again.");
    }
  }

  return <div className="home">
    <section className="welcome">
      <p className="eyebrow">Read in one language. Learn in another.</p>
      <h1>Read it. Teach it.<br />Remember it.</h1>
      <p>Ask about any page, explain it aloud in your own words, and Yaad brings back what you missed.</p>
      <div className="home-actions">
        <Link href={data?.readings[0] ? "/read?id=" + data.readings[0].material_id : "/read"}>
          {data?.readings[0] ? "Continue reading" : "Start reading"}
        </Link>
        <button onClick={demo} disabled={busy}>{busy ? "Opening…" : "Try demo"}</button>
        <Link href={data?.signedIn ? "/profile" : "/login"}>{data?.signedIn ? "My profile" : "Sign in"}</Link>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
    {data && <StudyPlan />}
    <section className="shelf">
      <div className="row-between"><h2>Pick up where you left off</h2>
        <Link href="/library" className="inline-link">Library →</Link></div>
      {failed ? <p role="status">Couldn’t load recent readings. Your library is still available.</p>
        : !data ? <p role="status">Opening your shelf…</p>
        : !data.readings.length ? <p>Open a reading and your last three will appear here.</p>
        : <div className="recent">
          {data.readings.map((item) => {
            const date = new Date(item.closed_at ?? item.observed_at);
            return <Link key={item.material_id} href={"/read?id=" + item.material_id}>
              <small>{item.text_mode ? "Paragraph " + (item.paragraph + 1) : "Page " + item.page}</small>
              <strong>{item.materials.title}</strong>
              <time dateTime={date.toISOString()}>{item.closed_at ? "Closed" : "Last read"} {date.toLocaleString(undefined,
                { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</time>
            </Link>;
          })}
        </div>}
    </section>
    <section className="shelf">
      <h2>What would you like to study?</h2>
      <div className="modes">
        {modes.map(([mode, title, description, path]) => <Link key={mode} href={mode === "topic" ? "/learn" : "/read?mode=" + mode}>
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>
          <strong>{title}</strong><span>{description}</span>
        </Link>)}
      </div>
    </section>
    <section className="shelf">
      <div className="row-between">
        <div><p className="kicker">How it works</p><h2>From a page to a memory</h2></div>
        <BookArt />
      </div>
      <ol className="steps">
        {steps.map(([number, title, text, products]) => <li key={number}>
          <span className="kicker">{number}</span><strong>{title}</strong><p>{text}</p><small>{products}</small>
        </li>)}
      </ol>
    </section>
  </div>;
}
