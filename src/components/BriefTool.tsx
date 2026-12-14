import { useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import "../tool.css";
import AiPanel from "./AiPanel";
import {
  analyse, applyReply, buildDoc, buildQuestions, renderMarkdown, renderText,
  EXAMPLES, MAX_CHARS, PRIORITY_LABEL, TYPE_LABEL, type Item, type Status,
} from "../engine/analyse";
import { applyReplyHistory, findReplyConflicts, replyEvidence, type ReplyHistoryEntry } from "../engine/reply-history";

type Tab = "evidence" | "brief" | "questions";
type Saved = {
  request: string; analysed: string; reply: string; appliedReply: string;
  edits: Record<string, string>; overrides: Record<string, Status>;
  checked: Record<string, boolean>; qEdits: Record<string, string>;
  replyHistory: ReplyRecord[];
};
type ReplyRecord = ReplyHistoryEntry;
type LocalProject = { id: string; name: string; updatedAt: string; state: Saved };
type ShareLink = { id: string; url: string; ownerToken: string; expiresAt: string };
type IncomingReply = { id: string; text: string; created_at: string };

const draftKey = (userId: string) => `briefready:v2:${userId}:draft`;
const sharesKey = (userId: string) => `briefready:v2:${userId}:shares`;
const blank: Saved = { request: "", analysed: "", reply: "", appliedReply: "", edits: {}, overrides: {}, checked: {}, qEdits: {}, replyHistory: [] };
const symbols: Record<Status, string> = { confirmed: "✓", unclear: "?", missing: "—" };

function validItem(value: unknown): value is Item {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<Item>;
  return typeof item.id === "string" && typeof item.label === "string" && ["confirmed", "unclear", "missing"].includes(item.status ?? "") && [1, 2, 3].includes(item.priority ?? 0) && typeof item.quote === "string" && Number.isInteger(item.start) && Number.isInteger(item.end) && typeof item.reason === "string" && typeof item.question === "string" && (item.source === "request" || item.source === "reply");
}

function validReply(value: unknown): value is ReplyRecord {
  if (!value || typeof value !== "object") return false;
  const record = value as Partial<ReplyRecord>;
  const resolutionsValid = record.resolutions === undefined || validMap(record.resolutions, (entry) => entry === "accept" || entry === "keep");
  return typeof record.id === "string" && typeof record.text === "string" && record.text.length <= MAX_CHARS && typeof record.createdAt === "string" && Array.isArray(record.items) && record.items.every(validItem) && Array.isArray(record.conflicts) && record.conflicts.every((id) => typeof id === "string") && resolutionsValid;
}

function validMap(value: unknown, accepts: (entry: unknown) => boolean): value is Record<string, string | boolean | Status> {
  return !!value && typeof value === "object" && !Array.isArray(value) && Object.values(value).every(accepts);
}

function validSaved(value: unknown): value is Saved {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<Saved>;
  return typeof state.request === "string" && state.request.length <= MAX_CHARS &&
    typeof state.analysed === "string" && state.analysed.length <= MAX_CHARS &&
    (state.reply === undefined || typeof state.reply === "string" && state.reply.length <= MAX_CHARS) &&
    (state.appliedReply === undefined || typeof state.appliedReply === "string" && state.appliedReply.length <= MAX_CHARS) &&
    validMap(state.edits, (entry) => typeof entry === "string") &&
    validMap(state.overrides, (entry) => entry === "confirmed" || entry === "unclear" || entry === "missing") &&
    validMap(state.checked, (entry) => typeof entry === "boolean") &&
    validMap(state.qEdits, (entry) => typeof entry === "string") &&
    (state.replyHistory === undefined || Array.isArray(state.replyHistory) && state.replyHistory.every(validReply));
}

function load(key: string): Saved {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return blank;
    const value = JSON.parse(raw);
    if (!validSaved(value)) return blank;
    const saved = { ...blank, ...value, replyHistory: value.replyHistory ?? [] };
    return saved;
  } catch { return blank; }
}

function loadShareLinks(key: string): ShareLink[] {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value.filter((entry) => entry && typeof entry.id === "string" && typeof entry.url === "string" && typeof entry.ownerToken === "string" && typeof entry.expiresAt === "string") : [];
  } catch { return []; }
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

export default function BriefTool({ userId }: { userId: string }) {
  const [s, setS] = useState<Saved>(() => load(draftKey(userId)));
  const [tab, setTab] = useState<Tab>("evidence");
  const [active, setActive] = useState("deliverable");
  const [notice, setNotice] = useState("");
  const [extra, setExtra] = useState<string[]>([]); // AI-suggested questions the user chose to add
  const [projects, setProjects] = useState<LocalProject[]>([]);
  const [projectsReady, setProjectsReady] = useState(false);
  const [scrollTick, setScrollTick] = useState(0);
  const [activeProjectId, setActiveProjectId] = useState("");
  const [shareLinks, setShareLinks] = useState<ShareLink[]>(() => loadShareLinks(sharesKey(userId)));
  const [shareReplies, setShareReplies] = useState<Record<string, IncomingReply[]>>({});
  const [shareReady, setShareReady] = useState(false);
  const [sharingOpen, setSharingOpen] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const patch = (p: Partial<Saved>) => setS((c) => ({ ...c, ...p }));

  useEffect(() => {
    try { localStorage.setItem(draftKey(userId), JSON.stringify(s)); } catch { /* storage unavailable */ }
  }, [s]);
  useEffect(() => {
    try { localStorage.setItem(sharesKey(userId), JSON.stringify(shareLinks)); } catch { setNotice("Could not save share-link controls in this browser."); }
  }, [shareLinks, userId]);
  useEffect(() => {
    let current = true;
    fetch("/api/project-share?health=1").then((response) => response.json()).then((value) => { if (current) setShareReady(value.configured === true); }).catch(() => { if (current) setShareReady(false); });
    return () => { current = false; };
  }, []);
  useEffect(() => {
    let active = true;
    const client = supabase;
    if (!client) return () => { active = false; };
    async function loadCloudProjects() {
      const { data, error } = await client!.from("brief_projects").select("id,name,payload,updated_at").eq("user_id", userId).order("updated_at", { ascending: false });
      if (!active) return;
      if (error) setNotice("Could not load saved projects. Check your connection and refresh.");
      else setProjects((data ?? []).filter((row) => validSaved(row.payload)).map((row) => ({ id: row.id, name: row.name, state: row.payload as Saved, updatedAt: row.updated_at })));
      setProjectsReady(true);
    }
    if (supabase) void loadCloudProjects();
    return () => { active = false; };
  }, [userId]);
  useEffect(() => {
    const client = supabase;
    if (!client || !projectsReady || !activeProjectId || !projects.some((project) => project.id === activeProjectId)) return;
    const timer = window.setTimeout(async () => {
      const { error } = await client.from("brief_projects").upsert({ id: activeProjectId, user_id: userId, name: projects.find((project) => project.id === activeProjectId)?.name, payload: s, updated_at: new Date().toISOString() });
      if (error) setNotice("Your latest project edits could not sync. Check your connection.");
      else setProjects((current) => current.map((project) => project.id === activeProjectId ? { ...project, state: s, updatedAt: new Date().toISOString() } : project));
    }, 450);
    return () => window.clearTimeout(timer);
  }, [s, activeProjectId, projectsReady, userId]);

  const analysis = useMemo(() => (s.analysed ? analyse(s.analysed) : null), [s.analysed]);
  useEffect(() => {
    if (!scrollTick || !analysis) return;
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("desk-heading")?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [scrollTick, analysis]);
  const items = useMemo<Item[]>(() => {
    if (!analysis) return [];
    const settled = applyReplyHistory(analysis, s.replyHistory);
    const withLegacyReply = s.appliedReply && !s.replyHistory.some((record) => record.text === s.appliedReply)
      ? applyReply({ ...analysis, items: settled }, s.appliedReply) : settled;
    return withLegacyReply.map((it) => {
      const o = s.overrides[it.id];
      return o && (o !== "confirmed" || it.quote) ? { ...it, status: o } : it;
    });
  }, [analysis, s.appliedReply, s.replyHistory, s.overrides]);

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
    setActiveProjectId("");
    patch({ analysed: s.request, reply: "", appliedReply: "", replyHistory: [], overrides: {}, edits: {}, checked: {}, qEdits: {} });
    setActive("deliverable"); setTab("evidence"); setExtra([]);
    setScrollTick((tick) => tick + 1);
  }
  function useExample(text: string) {
    setActiveProjectId("");
    patch({ request: text, analysed: text, appliedReply: "", reply: "", replyHistory: [], overrides: {}, edits: {}, checked: {}, qEdits: {} });
    setActive("deliverable"); setTab("evidence"); setExtra([]);
  }
  function clearAll() {
    try { localStorage.removeItem(draftKey(userId)); } catch { /* ignore */ }
    void supabase?.from("brief_projects").delete().eq("user_id", userId);
    setActiveProjectId(""); setProjects([]); setS(blank); setExtra([]); setNotice("Your draft and saved projects were cleared.");
  }
  async function copy(value: string, msg: string) {
    try { await navigator.clipboard.writeText(value); setNotice(msg); }
    catch { setNotice("Clipboard access is unavailable in this browser."); }
  }
  function recordClientReply(rawText: string) {
    if (!analysis) return;
    const text = rawText.trim();
    if (!text) { setNotice("Paste a client reply first."); return; }
    if (s.replyHistory.some((record) => record.text === text)) { setNotice("This reply is already in the history."); return; }
    const answerItems = replyEvidence(analysis, text);
    const conflicts = findReplyConflicts(analysis, s.replyHistory, answerItems);
    const record: ReplyRecord = { id: `reply-${Date.now()}`, text, createdAt: new Date().toISOString(), items: answerItems, conflicts, resolutions: {} };
    const before = items.filter((i) => i.status === "confirmed").length;
    const after = applyReply({ ...analysis, items }, text).filter((i) => i.status === "confirmed").length;
    patch({ appliedReply: text, replyHistory: [...s.replyHistory, record] });
    setNotice(conflicts.length ? `Reply saved. ${conflicts.length} changed detail(s) need your review.` : after > before ? `${after - before} point(s) settled by the reply.` : "Reply saved in the clarification history.");
  }

  function applyClientReply() { recordClientReply(s.reply); }

  function resolveReplyConflict(replyId: string, itemId: string, decision: "accept" | "keep") {
    patch({ replyHistory: s.replyHistory.map((record) => record.id === replyId
      ? { ...record, resolutions: { ...record.resolutions, [itemId]: decision } }
      : record) });
    setNotice(decision === "accept" ? "Updated answer used in the brief." : "Earlier answer kept in the brief.");
  }

  async function createShareLink() {
    if (!analysis) return;
    setShareBusy(true);
    try {
      const response = await fetch("/api/project-share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "create", project: s }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error === "sharing_unavailable" ? "The cloud share service is not configured yet." : "Could not create a share link. Please try again.");
      const url = `${window.location.origin}${window.location.pathname}?share=${encodeURIComponent(result.id)}#token=${encodeURIComponent(result.shareToken)}`;
      setShareLinks((current) => [{ id: result.id, url, ownerToken: result.ownerToken, expiresAt: result.expiresAt }, ...current]);
      setNotice("Read-only share link created. It expires in 7 days.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not create a share link."); }
    finally { setShareBusy(false); }
  }

  async function revokeShareLink(link: ShareLink) {
    setShareBusy(true);
    try {
      const response = await fetch("/api/project-share", { method: "POST", headers: { "content-type": "application/json", Authorization: `Bearer ${link.ownerToken}` }, body: JSON.stringify({ action: "revoke", id: link.id }) });
      if (!response.ok) throw new Error("Could not revoke this link. Please try again.");
      setShareLinks((current) => current.filter((entry) => entry.id !== link.id));
      setNotice("Share link revoked.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not revoke this link."); }
    finally { setShareBusy(false); }
  }

  async function checkShareReplies(link: ShareLink) {
    setShareBusy(true);
    try {
      const response = await fetch(`/api/project-share?id=${encodeURIComponent(link.id)}&responses=1`, { headers: { Authorization: `Bearer ${link.ownerToken}` } });
      if (!response.ok) throw new Error("Could not load replies for this link.");
      const result = await response.json() as { replies: IncomingReply[] };
      setShareReplies((current) => ({ ...current, [link.id]: result.replies }));
      setNotice(result.replies.length ? `${result.replies.length} client reply/replies loaded. Review the matching project before applying.` : "No client replies yet.");
    } catch (error) { setNotice(error instanceof Error ? error.message : "Could not load client replies."); }
    finally { setShareBusy(false); }
  }

  async function saveProject() {
    if (!analysis) { setNotice("Analyse a request before saving a project."); return; }
    const name = window.prompt("Name this project")?.trim();
    if (!name) return;
    if (!supabase) { setNotice("Project sync is not configured."); return; }
    const id = crypto.randomUUID();
    const projectName = name.slice(0, 80);
    const { error } = await supabase.from("brief_projects").insert({ id, user_id: userId, name: projectName, payload: s });
    if (error) { setNotice("Could not save this project to your account. Please try again."); return; }
    setProjects((current) => [{ id, name: projectName, updatedAt: new Date().toISOString(), state: s }, ...current]);
    setActiveProjectId(id);
    setNotice("Project saved to your private account.");
  }

  function openProject(id: string) {
    const project = projects.find((item) => item.id === id);
    if (!project) return;
    setActiveProjectId(project.id); setS({ ...blank, ...project.state, replyHistory: project.state.replyHistory ?? [] }); setExtra([]); setNotice(`Opened “${project.name}”.`);
  }

  function exportProject() {
    if (!analysis) { setNotice("Analyse a request before exporting a project."); return; }
    const body = JSON.stringify({ format: "briefready-project", version: 1, exportedAt: new Date().toISOString(), state: s }, null, 2);
    const url = URL.createObjectURL(new Blob([body], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "briefready-project.json"; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Project file downloaded. It includes the client request and replies; share it only with intended recipients.");
  }

  function importProject(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const value = JSON.parse(String(reader.result));
        const state = value?.state;
        if (value?.format !== "briefready-project" || value.version !== 1 || !validSaved(state)) throw new Error("invalid");
        setActiveProjectId(""); setS({ ...blank, ...state }); setExtra([]); setTab("evidence"); setNotice("Project imported. Review it before using or sharing it.");
      } catch { setNotice("That file is not a supported BriefReady project."); }
    };
    reader.readAsText(file);
  }

  return (
    <main id="tool" className="tool-shell">
      <div className="tool-inner">
        <header className="tool-intro">
          <div className="workspace-account"><span>Private workspace</span><button type="button" onClick={() => { void supabase?.auth.signOut(); }}>Sign out</button></div>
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
            <div className="project-actions" aria-label="Saved projects">
              <label htmlFor="saved-projects">Your cloud projects</label>
              <select id="saved-projects" value="" onChange={(e) => openProject(e.target.value)}>
                <option value="">{projectsReady ? "Open a saved project…" : "Loading your projects…"}</option>
                {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
              </select>
              <button type="button" className="outline-action" onClick={() => setSharingOpen(true)} disabled={!analysis}>Share project link</button>
              <button type="button" className="outline-action" onClick={saveProject} disabled={!analysis}>Save project</button>
              <button type="button" className="outline-action" onClick={exportProject} disabled={!analysis}>Export project file</button>
              <label className="outline-action file-action" htmlFor="project-file">Import project file</label>
              <input id="project-file" type="file" accept="application/json,.json" hidden onChange={(e) => { importProject(e.target.files?.[0]); e.currentTarget.value = ""; }} />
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
                    {s.replyHistory.length > 0 && <div className="reply-history"><h4>Clarification history · {s.replyHistory.length}</h4>{s.replyHistory.map((record, index) => <article key={record.id}><div className="reply-history-title"><strong>Reply {index + 1}</strong><time dateTime={record.createdAt}>{new Date(record.createdAt).toLocaleDateString()}</time></div><p>{record.text}</p>{record.items.map((item) => <small key={item.id}>{item.label}: “{item.quote}”</small>)}{record.conflicts.map((id) => {
                      const item = record.items.find((entry) => entry.id === id);
                      const prior = applyReplyHistory(analysis!, s.replyHistory.slice(0, index)).find((entry) => entry.id === id);
                      const choice = record.resolutions?.[id];
                      return <div className="reply-conflict" key={id}>
                        <p><strong>{item?.label ?? id} changed</strong>{prior?.quote ? <>: “{prior.quote}” → “{item?.quote}”</> : null}</p>
                        <div className="conflict-actions">
                          <button type="button" aria-pressed={choice === "accept"} onClick={() => resolveReplyConflict(record.id, id, "accept")}>Use this answer</button>
                          <button type="button" aria-pressed={choice === "keep"} onClick={() => resolveReplyConflict(record.id, id, "keep")}>Keep earlier answer</button>
                        </div>
                        <small role="status">{choice === "accept" ? "This answer is used in the brief." : choice === "keep" ? "The earlier answer is kept in the brief." : "Earlier answer retained until you choose."}</small>
                      </div>;
                    })}</article>)}</div>}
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
      {sharingOpen && <div className="share-backdrop">
        <section className="share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-title">
          <button type="button" className="share-close" onClick={() => setSharingOpen(false)} aria-label="Close sharing dialog">×</button>
          <p className="tool-kicker">PRIVATE PROJECT LINK</p>
          <h2 id="share-title">Share a brief and collect a reply</h2>
          <p>This uploads the current request, brief edits and client replies to BriefReady storage. Anyone with the link can view the brief and send a reply for 7 days. You can check replies and revoke the link from this browser.</p>
          {!shareReady && <p className="share-service-status" role="status">Cloud sharing needs a connected database before it can be used.</p>}
          <button type="button" className="primary-action" onClick={createShareLink} disabled={!shareReady || shareBusy || !analysis}>{shareBusy ? "Working…" : "Upload and create 7-day link"}</button>
          {shareLinks.length > 0 && <div className="share-link-list"><h3>Your active links</h3>{shareLinks.map((link) => <article key={link.id}>
            <input aria-label="Read-only share link" readOnly value={link.url} onFocus={(event) => event.currentTarget.select()} />
            <small>Expires {new Date(link.expiresAt).toLocaleString()}</small>
            <div><button type="button" className="outline-action" onClick={() => void copy(link.url, "Share link copied.")}>Copy link</button><button type="button" className="outline-action" onClick={() => void checkShareReplies(link)} disabled={shareBusy}>Check replies</button><button type="button" className="text-action" onClick={() => void revokeShareLink(link)} disabled={shareBusy}>Revoke</button></div>
            {(shareReplies[link.id] ?? []).map((incoming) => <div className="incoming-reply" key={incoming.id}><small>Received {new Date(incoming.created_at).toLocaleString()}</small><p>{incoming.text}</p><button type="button" className="text-action" onClick={() => { patch({ reply: incoming.text }); setTab("evidence"); setSharingOpen(false); setNotice("Reply loaded. Check that the correct project is open, then review and apply it."); }}>Load into reply box</button></div>)}
          </article>)}</div>}
        </section>
      </div>}
      {notice && <div className="tool-toast" role="status"><span>{notice}</span><button type="button" onClick={() => setNotice("")} aria-label="Dismiss notice">×</button></div>}
    </main>
  );
}
