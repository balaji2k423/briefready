import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import Hero from "./components/Hero";

import BriefTool from "./components/BriefTool";
import ClientReply from "./components/ClientReply";
import SharedProject from "./components/SharedProject";
import AccountGate from "./components/AccountGate";
import { supabase, supabaseReady } from "./lib/supabase";

export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  useEffect(() => {
    if (!supabase) { setAuthChecked(true); return; }
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) { setUser(data.session?.user ?? null); setAuthChecked(true); }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) { setUser(session?.user ?? null); setAuthChecked(true); }
    });
    return () => { active = false; listener.subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    const f = () => setHash(window.location.hash);
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  if (hash.startsWith("#reply=")) return <ClientReply />;
  const sharedId = new URLSearchParams(window.location.search).get("share");
  if (sharedId && hash.startsWith("#token=")) return <SharedProject id={sharedId} token={hash.slice(7)} />;
  if (!authChecked) return <main className="account-page"><p>Loading your workspace…</p></main>;
  if (!user) return <AccountGate client={supabase} configured={supabaseReady} />;
  return (
    <>
      <a className="skip-link" href="#tool">Skip to workspace</a>
      <Hero />
      
      <BriefTool userId={user.id} />
    </>
  );
}
