import { useState } from "react";

export default function TranslatePanel({ text, onUse }: { text: string; onUse?: (t: string) => void }) {
  const [out, setOut] = useState<{ language: string; english: string } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true); setErr("");
    try {
      const r = await fetch("/api/ai", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: "translate", text }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
      setOut(d);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <div>
      <button className="outline-action" onClick={go} disabled={busy || !text.trim()}>{busy ? "Translating…" : "🌐 Not English? Translate with AI"}</button>
      {err && <p role="status" style={{ color: "#f1d88a", fontSize: 13 }}>{err}</p>}
      {out && (
        <div className="notice-card" style={{ marginTop: 12 }}>
          <p style={{ margin: 0, fontSize: 12 }}>AI translation from {out.language}. These are not the client's own words, so quotes will point to this English version.</p>
          <p style={{ whiteSpace: "pre-wrap" }}>{out.english}</p>
          {onUse && <button className="primary-action" onClick={() => onUse(out.english)}>Analyse the translation</button>}
        </div>
      )}
    </div>
  );
}