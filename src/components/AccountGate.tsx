import { useState } from "react";
import type { FormEvent } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

type Props = { client: SupabaseClient | null; configured: boolean };

export default function AccountGate({ client, configured }: Props) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!client) return;
    setBusy(true);
    setMessage("");
    try {
      const result = mode === "signup"
        ? await client.auth.signUp({ email, password })
        : await client.auth.signInWithPassword({ email, password });
      if (result.error) throw result.error;
      if (mode === "signup" && !result.data.session) setMessage("Account created. Sign in with your email and password.");
    } catch (error) {
      const networkFailure = error instanceof TypeError || error instanceof Error && error.message.toLowerCase() === "failed to fetch";
      setMessage(networkFailure
        ? "BriefReady could not reach the account service. Check your connection or network-blocking extensions, then try again."
        : error instanceof Error ? error.message : "Could not authenticate. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function useJudgeAccount() {
    setMode("signin");
    setEmail("admin@gmail.com");
    setPassword("admin@2026");
    setMessage("");
  }

  return (
    <main className="account-page">
      <section className="account-story" aria-label="About BriefReady">
        <a className="account-brand" href="/">Brief<span>Ready</span></a>
        <div className="account-eyebrow"><span className="account-pulse" /> Scope clarity, from the first message</div>
        <h1>Turn a request into a <em>clear brief.</em></h1>
        <p className="account-story-copy">Bring the details into focus. Keep every decision tied to what your client actually said.</p>
        <div className="account-preview" aria-hidden="true">
          <div className="account-preview-head"><span>BRIEF FLOW / 01</span><span className="account-live"><i /> READY</span></div>
          <div className="account-request">
            <span className="account-step">01</span>
            <div><small>CLIENT MESSAGE</small><strong>“Build a modern website…”</strong></div>
            <span className="account-arrow">↘</span>
          </div>
          <div className="account-connector"><span /></div>
          <div className="account-outcomes">
            <div className="account-outcome account-outcome-clear"><span>✓</span><div><small>CONFIRMED</small><strong>Clear details</strong></div></div>
            <div className="account-outcome account-outcome-review"><span>~</span><div><small>NEEDS A LOOK</small><strong>Open questions</strong></div></div>
          </div>
          <div className="account-preview-foot"><span>Exact words. Better decisions.</span><span>02 / 03</span></div>
        </div>
        <p className="account-story-note">A clearer start for every project.</p>
      </section>
      <section className="account-card">
        <div className="account-card-top"><p className="tool-kicker">PRIVATE WORKSPACE</p><span className="account-card-mark">BR</span></div>
        <h2>{mode === "signin" ? "Welcome back." : "Create your workspace."}</h2>
        <p className="account-copy">Create a private workspace, or use the shared judge account to explore BriefReady.</p>
        {!configured ? <p className="account-alert" role="alert">Account sign-in is not configured yet. Add the Supabase URL and publishable key to the Vercel project environment.</p> : (
          <form onSubmit={submit}>
            <label htmlFor="account-email">Email</label>
            <input id="account-email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
            <label htmlFor="account-password">Password</label>
            <input id="account-password" type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} />
            <button className="primary-action" disabled={busy}>{busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}</button>
            {message && <p className="account-alert" role="status">{message}</p>}
            {mode === "signin" && <aside className="judge-access" aria-label="Judge demo account">
              <div className="judge-access-heading"><span>JUDGE ACCESS</span><span>Shared demo</span></div>
              <dl>
                <div><dt>Email</dt><dd>admin@gmail.com</dd></div>
                <div><dt>Password</dt><dd>admin@2026</dd></div>
              </dl>
              <p>Changes made in this shared account can be seen by other judges using it.</p>
              <button type="button" onClick={useJudgeAccount}>Use demo account</button>
            </aside>}
            <button className="account-switch" type="button" onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setMessage(""); }}>
              {mode === "signin" ? "New to BriefReady? Create an account" : "Already have an account? Sign in"}
            </button>
          </form>
        )}
      </section>
      <p className="account-foot">Secure sign-in <span /> Your work stays in your account</p>
    </main>
  );
}

