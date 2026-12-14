import { useEffect, useState } from "react";
import { analyse, buildDoc, buildQuestions, TYPE_LABEL, type Item, type Status } from "../engine/analyse";
import { applyReplyHistory, type ReplyHistoryEntry } from "../engine/reply-history";
import "../tool.css";

type SharedState = {
  request: string;
  analysed: string;
  replyHistory?: ReplyHistoryEntry[];
  appliedReply?: string;
  edits?: Record<string, string>;
  overrides?: Record<string, Status>;
  checked?: Record<string, boolean>;
  qEdits?: Record<string, string>;
};

export default function SharedProject({ id, token }: { id: string; token: string }) {
  const [shared, setShared] = useState<{ project: SharedState; expiresAt: string } | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [reply, setReply] = useState("");
  const [replyState, setReplyState] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);
  useEffect(() => {
    let current = true;
    fetch(`/api/project-share?id=${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (!response.ok) throw new Error("unavailable");
        return response.json();
      })
      .then((value) => { if (current) setShared(value); })
      .catch(() => { if (current) setUnavailable(true); });
    return () => { current = false; };
  }, [id, token]);

  async function sendReply() {
    const text = reply.trim();
    if (!text || replyBusy) return;
    setReplyBusy(true);
    setReplyState("");
    try {
      const response = await fetch("/api/project-share", {
        method: "POST",
        headers: { "content-type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: "reply", id, text }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error("This share link is unavailable. Ask the project owner for a new one.");
      setReply("");
      setReplyState(result.duplicate ? "This same reply was already received." : "Reply sent to the project owner.");
    } catch (error) {
      setReplyState(error instanceof Error ? error.message : "Could not send your reply. Try again.");
    } finally {
      setReplyBusy(false);
    }
  }

  if (!shared) return <main className="tool-shell"><div className="tool-inner"><p className="tool-kicker">BriefReady · read-only share</p><h1>{unavailable ? "This share link is unavailable." : "Opening shared brief…"}</h1><p>{unavailable ? "It may have expired, been revoked, or need its sharing service configured." : "Loading the shared project."}</p></div></main>;

  const source = shared.project;
  const analysis = analyse(source.analysed || source.request);
  const items: Item[] = applyReplyHistory(analysis, source.replyHistory ?? []).map((item) => {
    const override = source.overrides?.[item.id];
    return override && (override !== "confirmed" || item.quote) ? { ...item, status: override } : item;
  });
  const questions = buildQuestions(items).map((question) => source.qEdits?.[question.id] ?? question.text);
  const doc = buildDoc(analysis.type, items, source.edits ?? {}, source.checked ?? {}, questions);

  return <main className="tool-shell shared-project"><div className="tool-inner">
    <p className="tool-kicker">BriefReady · read-only share</p>
    <h1>Project brief</h1>
    <p className="shared-intro">A read-only copy shared for review. Link expires {new Date(shared.expiresAt).toLocaleString()}.</p>
    <div className="desk-card shared-card">
      <p><strong>Project type</strong><br/>{TYPE_LABEL[doc.type]}</p>
      <h2>Brief</h2>
      {doc.fields.map((field) => <div className="shared-field" key={field.label}><strong>{field.label}</strong><p>{field.value}</p>{field.source && <small>{field.source}</small>}</div>)}
      <h2>Deliverables checklist</h2>
      {doc.checklist.map((item) => <p className="shared-check" key={item.label}><span aria-hidden="true">{item.done ? "✓" : "□"}</span> {item.label}: {item.value}</p>)}
      <h2>Questions for the client</h2>
      {doc.questions.length ? doc.questions.map((question, index) => <p key={index}>{index + 1}. {question}</p>) : <p>All listed points are settled.</p>}
      <details><summary>Original client request</summary><pre>{source.request}</pre></details>
      <h2>Reply to the project owner</h2>
      <p>Your reply goes directly to the owner’s BriefReady inbox. It does not change the brief until the owner reviews and applies it.</p>
      <label className="shared-reply-label" htmlFor="shared-reply">Your answers or requested changes</label>
      <textarea id="shared-reply" rows={5} maxLength={10_000} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Write your answers here" />
      <button className="primary-action" type="button" onClick={() => void sendReply()} disabled={replyBusy || !reply.trim()}>{replyBusy ? "Sending…" : "Send reply"}</button>
      {replyState && <p role="status" className="shared-reply-status">{replyState}</p>}
    </div>
    <p className="share-privacy-note">Anyone with this link can view this copy and send a reply until it expires or the owner revokes it. Do not forward it beyond the intended reviewers.</p>
  </div></main>;
}
