import { useEffect, useMemo, useState } from "react";
import "../tool.css";
import AiPanel from "./AiPanel";
import {
  analyse, applyReply, buildDoc, buildQuestions, renderMarkdown, renderText,
  EXAMPLES, MAX_CHARS, PRIORITY_LABEL, TYPE_LABEL, type Item, type Status,
} from "../engine/analyse";

type Tab = "evidence" | "brief" | "questions";
type Saved = {
  request: string; analysed: string; reply: string; appliedReply: string;
  edits: Record<string, string>; overrides: Record<string, Status>;
  checked: Record<string, boolean>; qEdits: Record<string, string>;
};

const KEY = "briefready:v1";
const blank: Saved = { request: "", analysed: "", reply: "", appliedReply: "", edits: {}, overrides: {}, checked: {}, qEdits: {} };
const symbols: Record<Status, string> = { confirmed: "✓", unclear: "?", missing: "—" };

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...blank, ...JSON.parse(raw) } : blank;
  } catch { return blank; }
}

/** Splits the original text into plain-text pieces, marking quoted phrases. */
function segments(text: string, items: Item[]) {
  const marks = items.filter((i) => i.source === "request" && i.quote).sort((a, b) => a.start - b.start);
  const out: { t: string; it?: Item }[] = [];
  let pos = 0;
  for (const it of marks) {
    if (it.start < pos) continue;
    if (it.start > pos) out.push({ t: text.slice(pos, it.start) });
    out.push({ t: text.slice(it.start, it.end), it });
    pos = it.end;
  }
  if (pos < text.length) out.push({ t: text.slice(pos) });
  return out;
}

function save(name: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}

export default function BriefTool() {
  const [s, setS] = useState<Saved>(load);
  const [tab, setTab] = useState<Tab>("evidence");
  const [active, setActive] = useState("deliverable");
  const [notice, setNotice] = useState("");
  const [extra, setExtra] = useState<string[]>([]); // AI-suggested questions the user chose to add
  const patch = (p: Partial<Saved>) => setS((c) => ({ ...c, ...p }));

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ }
  }, [s]);

  const analysis = useMemo(() => (s.analysed ? analyse(s.analysed) : null), [s.analysed]);
  const items = useMemo<Item[]>(() => {
    if (!analysis) return [];
    return applyReply(analysis, s.appliedReply).map((it) => {
      const o = s.overrides[it.id];
      return o && (o !== "confirmed" || it.quote) ? { ...it, status: o } : it;
    });
  }, [analysis, s.appliedReply, s.overrides]);

  const questions = buildQuestions(items).map((x) => ({ ...x, text: s.qEdits[x.id] ?? x.text }));
  const counts = {
    confirmed: items.filter((i) => i.status === "confirmed").length,
    unclear: items.filter((i) => i.status === "unclear").length,
    missing: items.filter((i) => i.status === "missing").length,
  };
  const activeItem = items.find((i) => i.id === active) ?? items[0];
  const allTexts = [...questions.map((x) => x.text), ...extra];
  const doc = analysis ? buildDoc(analysis.type, items, s.edits, s.checked, allTexts) : null;
  const questionText = allTexts.map((q, i) => `${i + 1}. ${q}`).join("\n");
  const message = `Hi! Before I start, a few quick questions:\n\n${questionText}\n\nThanks!`;

  function run() {
    if (!s.request.trim()) { setNotice("Paste a client message first."); return; }
    patch({ analysed: s.request, appliedReply: "", overrides: {}, edits: {}, checked: {}, qEdits: {} });
    setActive("deliverable"); setTab("evidence"); setExtra([]);
  }
  function useExample(text: string) {
    patch({ request: text, analysed: text, appliedReply: "", reply: "", overrides: {}, edits: {}, checked: {}, qEdits: {} });
    setActive("deliverable"); setTab("evidence"); setExtra([]);
  }
  function clearAll() {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    setS(blank); setExtra([]); setNotice("All saved data cleared.");
  }
  async function copy(value: string, msg: string) {
    try { await navigator.clipboard.writeText(value); setNotice(msg); }
    catch { setNotice("Clipboard access is unavailable in this browser."); }
  }
  function applyClientReply() {
    if (!analysis) return;
    const before = analysis.items.filter((i) => i.status === "confirmed").length;
    const after = applyReply(analysis, s.reply).filter((i) => i.status === "confirmed").length;
    patch({ appliedReply: s.reply });
    setNotice(after > before ? `${after - before} point(s) settled by the reply.` : "The reply did not settle any open point.");
  }

  return (
    <main id="tool" className="tool-shell">
      <div className="tool-inner">
        <header className="tool-intro">
          <p className="tool-kicker">Your workspace / 01</p>
          <h1>From message to <em>meaning.</em></h1>
          <p>Paste the exact words your client sent. See what is settled, what is vague and what is missing, then send focused questions.</p>
        </header>

        <div className="composer-grid">
          <section className="composer-card" aria-labelledby="composer-heading">
            <div className="card-heading">
              <div><span className="tool-kicker">Input / A</span><h2 id="composer-heading">Client request</h2></div>
              <span className="character-count">{s.request.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}</span>
            </div>
            <label className="sr-only" htmlFor="request-text">Client request</label>
            <textarea id="request-text" maxLength={MAX_CHARS} rows={7} value={s.request}
              onChange={(e) => patch({ request: e.target.value })} placeholder="Paste an email or message here…" />
            <div className="example-row">
              <span>Try an example</span>
              {EXAMPLES.map((ex) => <button type="button" className="chip" key={ex.label} onClick={() => useExample(ex.text)}>{ex.label}</button>)}
            </div>
            <div className="composer-actions">
              <button type="button" className="text-action" onClick={clearAll}>Clear all data</button>
              <button type="button" className="primary-action" onClick={run}>Analyse request →</button>
            </div>
          </section>
          <aside className="guidance-card">
            <span className="guidance-star" aria-hidden="true">✳</span>
            <p className="tool-kicker">The rule / 001</p>
            <h2>No quote.<br /><em>No claim.</em></h2>
            <p>Confirmed details come from the client's own words. Everything else stays “To be confirmed”.</p>
            <div className="guidance-foot">● Analysed in your browser · AI only on click · Drafts are for human review</div>
          </aside>
        </div>

        <section className="review-desk" aria-labelledby="desk-heading">
          <div className="desk-heading">
            <div><p className="tool-kicker">Output / 02</p><h2 id="desk-heading">The review desk.</h2></div>
            <p>Inspect the evidence, edit the draft, then send focused questions.</p>
          </div>

          {!analysis && (
            <div className="empty-state">
              <span className="empty-symbol" aria-hidden="true">↗</span>
              <div><p className="tool-kicker">Waiting for a request</p><h3>See the workflow in action.</h3><p>Paste a message above and press Analyse, or try one of the examples.</p></div>
              <button type="button" className="outline-action" onClick={() => useExample(EXAMPLES[1].text)}>Load example</button>
            </div>
          )}

          {analysis?.notice && <div className="notice-card" role="alert">{analysis.notice}</div>}

          {analysis && !analysis.notice && activeItem && doc && (
            <div className="review-stage">
              <div className="stage-banner"><span>● Project type: {TYPE_LABEL[analysis.type]}</span><span>Draft · review before sending</span></div>
              <div className="result-summary">
                <div className="summary-heading"><span className="tool-kicker">Review / 001</span><h3>What the request tells us.</h3></div>
                {(["confirmed", "unclear", "missing"] as Status[]).map((st) => (
                  <div className={`summary-count ${st}`} key={st}><strong>{counts[st]}</strong><span>{st}</span></div>
                ))}
              </div>

              <div className="view-tabs" role="tablist" aria-label="Review views">
                {([["evidence", "Evidence review"], ["brief", "Draft brief"], ["questions", "Client questions"]] as [Tab, string][]).map(([t, name], i) => (
                  <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
                    0{i + 1} <span>{name}</span>
                  </button>
                ))}
              </div>

              {tab === "evidence" && (
                <div className="desk-grid">
                  <div className="desk-card">
                    <div className="desk-card-heading"><span className="tool-kicker">Source / original message</span><span>Click a phrase</span></div>
                    <p className="source-text">
                      {segments(analysis.text, items).map((seg, i) => seg.it ? (
                        <button type="button" key={i}
                          className={`hl ${seg.it.status}${seg.it.id === activeItem.id ? " active" : ""}`}
                          onClick={() => setActive(seg.it!.id)}>{seg.t}</button>
                      ) : <span key={i}>{seg.t}</span>)}
                    </p>
                    <div className="source-detail">
                      <span className="tool-kicker">Selected: {activeItem.label}</span>
                      <strong>{activeItem.quote ? `“${activeItem.quote}”` : "No source quote"}</strong>
                      <p>{activeItem.reason}</p>
                      <label className="override">Label
                        <select value={activeItem.status}
                          onChange={(e) => patch({ overrides: { ...s.overrides, [activeItem.id]: e.target.value as Status } })}>
                          <option value="confirmed" disabled={!activeItem.quote}>Confirmed</option>
                          <option value="unclear">Unclear</option>
                          <option value="missing">Missing</option>
                        </select>
                      </label>
                      {!activeItem.quote && <small>Confirmed needs a supporting quote.</small>}
                    </div>
                  </div>
                  <div className="desk-card">
                    <div className="desk-card-heading"><span className="tool-kicker">Classified points</span><span>{items.length} points</span></div>
                    <div className="point-list">
                      {items.map((it) => (
                        <button type="button" key={it.id} className={it.id === activeItem.id ? "point-row selected" : "point-row"} onClick={() => setActive(it.id)}>
                          <span className={`point-icon ${it.status}`}>{symbols[it.status]}</span>
                          <span className="point-copy"><strong>{it.label}</strong><small>{it.quote ? `“${it.quote}”` : it.reason}</small></span>
                          <span className={`point-tag ${it.status}`}>{it.status}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {tab === "brief" && (
                <div className="desk-grid">
                  <div className="desk-card brief-card">
                    <div className="desk-card-heading"><span className="tool-kicker">BriefReady / working draft</span><span>Editable</span></div>
                    <h3>Project brief</h3>
                    <p>Open points stay “To be confirmed” until the client answers.</p>
                    <div className="brief-fields">
                      {items.map((it) => (
                        <label key={it.id} className="brief-field">
                          <span>{it.label}</span>
                          <input value={s.edits[it.id] ?? (it.status === "confirmed" ? it.quote : "")}
                            onChange={(e) => patch({ edits: { ...s.edits, [it.id]: e.target.value } })} placeholder="To be confirmed" />
                          <small>{it.status === "confirmed" && it.quote ? `Source (${it.source}): “${it.quote}”` : "Open point · To be confirmed"}</small>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className="desk-card checklist-card">
                    <div className="desk-card-heading"><span className="tool-kicker">Verification</span><span>{Object.values(s.checked).filter(Boolean).length} / {items.length} checked</span></div>
                    <h3>Deliverables checklist</h3>
                    <p>Tick each point as you verify it with the client.</p>
                    <div className="checklist">
                      {items.map((it) => (
                        <label key={it.id}>
                          <input type="checkbox" checked={!!s.checked[it.id]} onChange={(e) => patch({ checked: { ...s.checked, [it.id]: e.target.checked } })} />
                          <span><strong>{it.label}</strong><small>{doc.fields.find((f) => f.label === it.label)?.value}</small></span>
                        </label>
                      ))}
                    </div>
                    <div className="export-row">
                      <button type="button" className="primary-action" onClick={() => copy(renderMarkdown(doc), "Brief copied.")}>Copy brief ↗</button>
                      <button type="button" className="outline-action" onClick={() => save("project-brief.md", renderMarkdown(doc))}>Download .md</button>
                      <button type="button" className="outline-action" onClick={() => save("project-brief.txt", renderText(doc))}>Download .txt</button>
                    </div>
                  </div>
                </div>
              )}

              {tab === "questions" && (
                <>
                  <div className="desk-grid questions-grid">
                    <div className="questions-intro">
                      <span className="tool-kicker">Next conversation</span>
                      <h3>Ask what<br /><em>matters.</em></h3>
                      <p>Ordered by what blocks the work first. Edit the wording before you send it.</p>
                      <div className="export-row">
                        <button type="button" className="primary-action" disabled={!allTexts.length} onClick={() => copy(questionText, "Questions copied.")}>Copy questions ↗</button>
                        <a className="outline-action" target="_blank" rel="noopener noreferrer"
                          href={`mailto:?subject=${encodeURIComponent("Quick questions about your project")}&body=${encodeURIComponent(message)}`}>Email</a>
                        <a className="outline-action" target="_blank" rel="noopener noreferrer"
                          href={`https://wa.me/?text=${encodeURIComponent(message)}`}>WhatsApp</a>
                      </div>
                    </div>
                    <div className="desk-card question-list">
                      {questions.length === 0 && <p className="all-clear">Every point is confirmed. Nothing left to ask.</p>}
                      {questions.map((x, i) => (
                        <div className="question-row" key={x.id}>
                          <span className="question-number">{String(i + 1).padStart(2, "0")}</span>
                          <div>
                            <span className="question-priority">{PRIORITY_LABEL[x.priority]}</span>
                            <label className="sr-only" htmlFor={`q-${x.id}`}>Question {i + 1}</label>
                            <textarea id={`q-${x.id}`} rows={2} value={x.text} onChange={(e) => patch({ qEdits: { ...s.qEdits, [x.id]: e.target.value } })} />
                          </div>
                        </div>
                      ))}
                    
                      {extra.map((q, i) => (
                        <div className="question-row" key={q}>
                          <span className="question-number">{String(questions.length + i + 1).padStart(2, "0")}</span>
                          <div>
                            <span className="question-priority">AI suggestion</span>
                            <p style={{ margin: 0 }}>{q}</p>
                            <button type="button" className="text-action" onClick={() => setExtra(extra.filter((x) => x !== q))}>Remove</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="reply-card">
                    <div><span className="tool-kicker">Client reply update</span><h3>Did the client answer?</h3>
                      <p>Paste the reply. Points it settles move to Confirmed, quoting the reply.</p></div>
                    <label className="sr-only" htmlFor="reply-text">Client reply</label>
                    <textarea id="reply-text" rows={4} maxLength={MAX_CHARS} value={s.reply} onChange={(e) => patch({ reply: e.target.value })} placeholder="e.g. 5 pages, we'll send the logo, live by 15 March." />
                    <button type="button" className="primary-action" onClick={applyClientReply}>Update from reply →</button>
                  </div>
                </>
              )}
            
              <div id="ai-panel"><AiPanel
                    analysis={analysis}
                    items={items}
                    questions={allTexts}
                    edits={s.edits}
                    onAddQuestion={(q) => setExtra((e) => (!q.trim() || e.includes(q) ? e : [...e, q]))}
                    onUseText={useExample}
                  /></div>
            </div>
          )}
        </section>
      </div>

      <footer className="tool-footer"><strong>BriefReady</strong><span>Clarity before commitment.</span><span>Rule-based engine in your browser · Text is sent out only if you press an AI or Send button</span></footer>
      {notice && <div className="tool-toast" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice("")} aria-label="Dismiss notice">×</button></div>}
    </main>
  );
}