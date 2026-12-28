"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Identity } from "@/lib/identity";
import { noteRequest } from "@/lib/note-request";
import { LanguageSelect } from "./LanguageSelect";
import type { Language } from "@/lib/languages";

const blank = { name: "", profession: "", answer_language: null };
type Details = { identity: Identity | null; signedIn: boolean };

export function ProfileDetails({ welcome = false }: { welcome?: boolean }) {
  const router = useRouter();
  const [fields, setFields] = useState<Identity | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const reset = () => { setFields(blank); setMessage(""); };
    window.addEventListener("yaad-data-cleared", reset);
    noteRequest<Details>("/api/identity", "Couldn’t load your profile.", { signal: controller.signal })
      .then(({ identity, signedIn }) => {
        if (controller.signal.aborted) return;
        if (welcome && (!signedIn || identity)) return router.replace("/");
        setFields(identity ?? blank);
        setSignedIn(signedIn);
      }).catch(() => {
        if (!controller.signal.aborted) setMessage("Couldn’t load your profile. Please reload.");
      });
    return () => {
      controller.abort();
      window.removeEventListener("yaad-data-cleared", reset);
    };
  }, [router, welcome]);

  async function save(value: Identity) {
    setBusy(true);
    setMessage("");
    try {
      const result = await noteRequest<{ identity: Identity }>("/api/identity", "Couldn’t save your profile.", {
        method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(value),
      });
      setFields(result.identity);
      if (welcome) router.replace("/");
      else setMessage("Profile saved");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Couldn’t save your profile.");
    } finally {
      setBusy(false);
    }
  }

  function changeLanguage(language: Language | null) {
    setMessage("");
    setFields(current => current && { ...current, answer_language: language });
  }

  return <section className="card stack">
    <div className="row-between">
      <h2 className="result-title">{welcome ? "Tell us about yourself" : "About you"}</h2>
      {!welcome && <Link className="inline-link" href="/login">{signedIn ? "Manage sign-in" : "Sign in"}</Link>}
    </div>
    {fields ? <form className="stack" onSubmit={(e) => { e.preventDefault(); void save(fields); }}>
      {!signedIn && <small>Guest profile · available in this browser</small>}
      <label>Name<input className="text-input" autoComplete="name" value={fields.name} maxLength={60}
        onChange={(e) => { setMessage(""); setFields({ ...fields, name: e.target.value }); }} /></label>
      <label>Profession<input className="text-input" placeholder="Student, teacher…" value={fields.profession} maxLength={80}
        onChange={(e) => { setMessage(""); setFields({ ...fields, profession: e.target.value }); }} /></label>
      <div className="preferred-language">
        <label htmlFor="preferred-language">Preferred answer language</label>
        <LanguageSelect id="preferred-language" label="Preferred answer language" value={fields.answer_language ?? ""}
          onChange={changeLanguage} disabled={busy}
          auto={{ label: "Match my question", reset: () => changeLanguage(null) }} />
        <small>Used in Read and Learn anything. You can switch languages in each chat.</small>
      </div>
      <div className="row-between">
        <button type="submit" className="send-btn" disabled={busy}>{welcome ? "Continue" : "Save profile"}</button>
        {welcome && <button type="button" className="study-btn" disabled={busy} onClick={() => save(blank)}>Skip for now</button>}
      </div>
    </form> : !message && <p>Opening your profile…</p>}
    {message && <span role="status">{message}</span>}
    {welcome && message && <Link href="/">Continue to Yaad</Link>}
  </section>;
}
