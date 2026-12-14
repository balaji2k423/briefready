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
      <section className="account-card">
        <a className="account-brand" href="/">Brief<span>Ready</span></a>
        <p className="tool-kicker">PRIVATE WORKSPACE</p>
        <h1>{mode === "signin" ? "Welcome back." : "Create your workspace."}</h1>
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
      <p className="account-foot">A clear brief is a better beginning.</p>
    </main>
  );
}

