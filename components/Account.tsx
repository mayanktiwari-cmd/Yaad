"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createClient } from "@aws-amplifygen3/backend-client-js";
import { noteRequest } from "@/lib/note-request";

export function Account({ url, publishableKey }: { url?: string; publishableKey?: string }) {
  const router = useRouter();
  const [register, setRegister] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [google, setGoogle] = useState(false);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [client] = useState(() => typeof window !== "undefined" && url && publishableKey
    ? createClient(url, publishableKey, { auth: { sessionStore: "cookie" } }) : null);

  useEffect(() => {
    let active = true;
    async function check() {
      try {
        // Allow the SDK to finish a social redirect before asking the server.
        if (client) await client.auth.getSession();
        const result = await noteRequest<{ signedIn: boolean }>("/api/session", "Session unavailable.");
        if (active) {
          setSignedIn(result.signedIn);
          if (result.signedIn && location.search.includes("continue=1")) location.replace("/welcome");
        }
      } catch {
        if (active) {
          setSignedIn(false);
          setMessage("We couldn’t verify this session. Sign in again.");
        }
      }
    }
    void check();
    if (client) {
      client.auth.getMethods().then(({ data }) => {
        if (active) setGoogle(data?.social?.some((method) => method.id === "google") ?? false);
      }).catch(() => { if (active) setGoogle(false); });
    }
    return () => { active = false; };
  }, [client]);

  async function submit(action: "email" | "google" | "logout" | "demo", form?: FormData) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    const callbackURL = location.origin + "/login?continue=1";
    try {
      if (action === "demo") {
        const { materialId } = await noteRequest<{ materialId: string }>("/api/demo", "Couldn’t open the sample.", { method: "POST" });
        router.push("/read?id=" + encodeURIComponent(materialId));
        return;
      }
      if (!client) throw new Error("Sign-in unavailable.");
      if (action === "logout") {
        const { error } = await client.auth.signOut();
        if (error) throw error;
        location.replace("/login");
        return;
      }
      if (action === "google") {
        const { error } = await client.auth.signIn.social({ provider: "google", callbackURL });
        if (error) throw error;
        return;
      }
      const email = String(form?.get("email")).trim();
      const password = String(form?.get("password"));
      if (register) {
        const { data, error } = await client.auth.signUp.email({ email, password, callbackURL });
        if (error) throw error;
        if (!data?.session) {
          setRegister(false);
          setMessage("Check your email to verify your address. Then sign in here.");
          return;
        }
      } else {
        const { error } = await client.auth.signIn.email({ email, password });
        if (error) throw error;
      }
      const result = await noteRequest<{ signedIn: boolean }>("/api/session", "Session unavailable.");
      if (!result.signedIn) throw new Error("Session unavailable.");
      location.replace("/welcome");
    } catch {
      setMessage(action === "google" ? "Google sign-in is unavailable. Try email or the demo."
        : action === "email" ? "Check your email address, verification and password, then try again."
        : "Couldn’t complete that request. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="card stack">
    {signedIn === null ? <p>Checking session…</p> : signedIn ? <>
      <p>Signed in to Yaad</p>
      <button className="study-btn" disabled={busy} onClick={() => submit("logout")}>Sign out</button>
    </> : <>
      {client ? <>
        {google && <button className="study-btn" disabled={busy} onClick={() => submit("google")}>Continue with Google</button>}
        <form className="stack" onSubmit={(event) => {
          event.preventDefault();
          void submit("email", new FormData(event.currentTarget));
        }}>
          <label>Email<input className="text-input" required type="email" name="email" autoComplete="email" /></label>
          <label>Password<input className="text-input" required type="password" name="password"
            minLength={register ? 10 : 1} maxLength={128} autoComplete={register ? "new-password" : "current-password"} /></label>
          {register && <small>Use at least 10 characters.</small>}
          <button className="send-btn" disabled={busy}>{register ? "Create account" : "Sign in"}</button>
        </form>
        <button className="study-btn" disabled={busy} onClick={() => { setRegister(!register); setMessage(""); }}>
          {register ? "Already registered? Sign in" : "Create an account"}
        </button>
      </> : <p>Account sign-in is unavailable on this deployment.</p>}
      <button className="study-btn" disabled={busy} onClick={() => submit("demo")}>Try demo</button>
      <small>Guest work stays with this browser, separate from your account.</small>
    </>}
    {message && <p role="status">{message}</p>}
  </div>;
}
