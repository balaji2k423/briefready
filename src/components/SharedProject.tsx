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
    </div>
    <p className="share-privacy-note">Anyone with this link can view this copy until it expires or the owner revokes it. Do not forward it beyond the intended reviewers.</p>
  </div></main>;
}
