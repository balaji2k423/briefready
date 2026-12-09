import { useMemo, useState } from "react";
import "../tool.css";
import { decodeQuestions, formatAnswers } from "../engine/share";

/** What the client sees. Nothing is sent from this page; answers stay in the browser until the client copies or emails them. */
export default function ClientReply() {
  const data = useMemo(() => decodeQuestions(window.location.hash), []);
  const [ans, setAns] = useState<string[]>(() => (data ? data.q.map(() => "") : []));
  const [msg, setMsg] = useState("");
  if (!data) return <main className="tool-shell"><div className="tool-inner"><p>This link is not valid. Please ask for a new one.</p></div></main>;
  const text = formatAnswers(data.q, ans);
  const copy = () => navigator.clipboard.writeText(text).then(() => setMsg("Copied. Paste it into your reply."), () => setMsg("Could not copy. Select the answers and copy manually."));
  return (
    <main className="tool-shell">
      <div className="tool-inner">
        <p className="tool-kicker">BriefReady · client questions</p>
        <h1 style={{ fontSize: "clamp(34px,5vw,60px)", lineHeight: 1.05, margin: "16px 0 12px" }}>A few quick questions</h1>
        <p style={{ color: "#a8c3b5", maxWidth: 560 }}>Short answers are fine. Nothing is sent from this page. Your answers stay in your browser until you copy or email them.</p>
        <div className="desk-card question-list" style={{ marginTop: 28 }}>
          {data.q.map((q, i) => (
            <div key={i} className="question-row">
              <span className="question-number">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <label htmlFor={`a${i}`} style={{ fontWeight: 600 }}>{q}</label>
                <textarea id={`a${i}`} rows={2} maxLength={1000} value={ans[i]} placeholder="Your answer" style={{ borderColor: "#d4a93744", background: "#03170f", marginTop: 8 }}
                  onChange={(e) => setAns(ans.map((v, j) => (j === i ? e.target.value : v)))} />
              </div>
            </div>
          ))}
          <div className="export-row">
            <button className="primary-action" onClick={copy} disabled={!text}>Copy my answers</button>
            {data.r && text && (
              <a className="outline-action" href={`mailto:${data.r}?subject=${encodeURIComponent("Answers to your questions")}&body=${encodeURIComponent(text)}`}>Email my answers</a>
            )}
          </div>
          {msg && <p role="status" style={{ color: "#f1d88a", fontSize: 13 }}>{msg}</p>}
        </div>
      </div>
    </main>
  );
}