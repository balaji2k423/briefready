import { useState } from "react";
import type { Analysis, Item } from "../engine/analyse";
import { clarityScore, contradictions, verifyAi, type AiFinding } from "../engine/extras";
import { buildReplyLink } from "../engine/share";
import ScopeSheet from "./ScopeSheet";
import TranslatePanel from "./TranslatePanel";

async function post(url: string, body: unknown) {
  const controller = url === "/api/ai" ? new AbortController() : undefined;
  const timer = controller ? setTimeout(() => controller.abort(), 9_000) : undefined;
  try {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: controller?.signal });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || `Request failed (${r.status})`);
    return d;
  } catch (error) {
    if (controller?.signal.aborted) throw new Error("AI request timed out. Please try again.");
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

type Props = { analysis: Analysis; items: Item[]; questions: string[]; edits?: Record<string, string>; onAddQuestion?: (q: string) => void; onUseText?: (t: string) => void };

export default function AiPanel({ analysis, items, questions, edits, onAddQuestion, onUseText }: Props) {
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [found, setFound] = useState<AiFinding[]>([]);
  const [mail, setMail] = useState({ to: "", from: "", subject: "", body: "" });
  const score = clarityScore(items);
  const clashes = contradictions(analysis.text);
  const copyLink = () =>
    navigator.clipboard.writeText(buildReplyLink(questions, mail.from)).then(
      () => setMsg("Client link copied. The client answers in their browser and sends you the text. Paste it into the reply box."),
      () => setMsg("Could not copy the link. Allow clipboard access and try again.")
    );
  const run = async (name: string, fn: () => Promise<void>) => {
    setBusy(name); setMsg("");
    try { await fn(); } catch (e: any) { setMsg(e.message); } finally { setBusy(""); }
  };

  const askGaps = () => run("gaps", async () => {
    const d = await post("/api/ai", { mode: "gaps", text: analysis.text, known: items.map((i) => ({ label: i.label, status: i.status, quote: i.quote, question: i.question })) });
    const ok = verifyAi(analysis.text, d.findings);
    setFound(ok);
    setMsg(ok.length ? `${ok.length} additional scope question(s) found. Suggestions without a source quote were discarded.` : "No additional AI suggestions this time. Review the checklist above for the request’s existing gaps.");
  });

  const draft = () => run("draft", async () => {
    const d = await post("/api/ai", { mode: "email", questions: questions.map((q, i) => `${i + 1}. ${q}`), sender: mail.from });
    let body: string = d.body;
    const lost = questions.filter((q) => !body.includes(q)); // AI may not alter or drop a question
    if (lost.length) body += "\n\n" + lost.map((q) => `- ${q}`).join("\n");
    setMail((m) => ({ ...m, subject: d.subject, body }));
  });

  const send = () => run("send", async () => {
    if (!window.confirm(`Send this email to ${mail.to}?`)) return;
    await post("/api/send", { to: mail.to, replyTo: mail.from, subject: mail.subject, body: mail.body, confirm: true });
    setMail({ to: "", from: "", subject: "", body: "" });
    setMsg("Email sent. Please check your spam folder if it doesn’t appear in your inbox.");
  });

  return (
    <div className="desk-card" style={{ marginTop: 20 }}>
      <div className="desk-card-heading">
        <div><p className="tool-kicker">AI helper and mail</p><h3 style={{ fontSize: 26, margin: "8px 0 0" }}>Clarity {score}/100</h3></div>
        <span>draft only</span>
      </div>

      {clashes.map((c) => (
        <p key={c.a + c.b} className="notice-card" style={{ margin: "16px 0 0" }}>⚠ “{c.a}” vs “{c.b}”: {c.note}</p>
      ))}

      <div className="export-row">
        <button className="outline-action" onClick={askGaps} disabled={!!busy}>{busy === "gaps" ? "Thinking…" : "✦ Ask AI for missed gaps"}</button>
        <button className="outline-action" onClick={draft} disabled={!!busy || !questions.length}>{busy === "draft" ? "Writing…" : "✎ Draft email with AI"}</button>
        <button className="outline-action" onClick={copyLink} disabled={!questions.length}>🔗 Copy client answer link</button>
      </div>
      <p style={{ fontSize: 12, color: "#a8c3b5" }}>Text is sent to the AI only when you press an AI button. Every AI quote is checked against your pasted text. The AI runs on a free-tier service, so do not paste confidential client details.</p>

      {found.map((f) => (
        <div key={f.start} className="brief-field" style={{ gridTemplateColumns: "1fr auto" }}>
          <span>“{f.quote}” <small style={{ display: "block", fontWeight: 400 }}>AI suggestion · {f.label}: {f.reason}</small></span>
          {onAddQuestion && <button className="text-action" onClick={() => onAddQuestion(f.question)}>Add question</button>}
        </div>
      ))}

      {mail.body && (
        <div style={{ display: "grid", gap: 10, marginTop: 20 }}>
          <label className="sr-only" htmlFor="m-to">Client email</label>
          <input id="m-to" placeholder="Client email" value={mail.to} onChange={(e) => setMail({ ...mail, to: e.target.value })} className="brief-field-input" style={inp} />
          <label className="sr-only" htmlFor="m-from">Your email</label>
          <input id="m-from" placeholder="Your email (replies come here)" value={mail.from} onChange={(e) => setMail({ ...mail, from: e.target.value })} style={inp} />
          <input aria-label="Subject" value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} style={inp} />
          <textarea aria-label="Email body" rows={9} value={mail.body} onChange={(e) => setMail({ ...mail, body: e.target.value })} style={{ ...inp, resize: "vertical" }} />
          <button className="primary-action" onClick={send} disabled={!!busy || !mail.to || !mail.from}>{busy === "send" ? "Sending…" : "Send email"}</button>
        </div>
      )}
      <div style={{ marginTop: 20, display: "grid", gap: 14 }}>
        <ScopeSheet type={analysis.type} items={items} edits={edits} questions={questions} />
        <TranslatePanel text={analysis.text} onUse={onUseText} />
      </div>
      {msg && <p role="status" style={{ color: "#f1d88a", fontSize: 13 }}>{msg}</p>}
    </div>
  );
}
const inp: React.CSSProperties = { width: "100%", padding: 10, border: "1px solid #d4a93733", borderRadius: 10, background: "#03170f", color: "#f4eed8", font: "400 14px Inter,sans-serif" };

