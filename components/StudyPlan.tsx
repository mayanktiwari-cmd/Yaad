"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { noteRequest } from "@/lib/note-request";
import { todaysTasks, type Plan } from "@/lib/plan";

export function StudyPlan() {
  const [plan, setPlan] = useState<Plan>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    noteRequest<Plan>("/api/plan", "Plan unavailable.", { signal: controller.signal })
      .then(setPlan).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, []);
  if (failed) return <Link href="/revise">Plan unavailable. Open revision →</Link>;
  if (!plan) return null;
  const tasks = todaysTasks(plan);
  if (!tasks.length && !plan.links.length) return null;
  return <section className="shelf stack">
    <h2>Today’s study plan</h2>
    <div className="recent">{tasks.map((t,i) => <Link href={t.href} key={t.href}>
      <small>{i+1} · {t.label}</small><strong>{t.detail}</strong>
    </Link>)}</div>
    {!plan.challenges && <>
    {!!plan.recent.length && <details className="card">
      <summary>What you remember · Last check per reading</summary>
      {plan.recent.map(r => <div key={r.id}>
        <h3>{r.title}</h3>
        {r.concepts.map((c,i) => <p key={i}><strong className={c.result}>{c.result}</strong> · {c.title}</p>)}
      </div>)}
    </details>}
    <h3>Knowledge map</h3>
    {!plan.links.length && <p>New readings are checked for connections automatically. You can also choose Find connections on an older reading.</p>}
    {plan.links.map(link => <div key={link.id} className="card">
      <div className="map-pair"><Link href={"/read?id="+link.source}>{link.first}</Link>
        <span aria-hidden="true">↔</span><Link href={"/read?id="+link.target}>{link.second}</Link></div>
      <p>{link.reason}</p>
    </div>)}
    </>}
  </section>;
}
