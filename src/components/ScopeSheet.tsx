import { createPortal } from "react-dom";
import "../print.css";
import { buildDoc, TYPE_LABEL, type Item, type ProjectType } from "../engine/analyse";

type Props = { type: ProjectType; items: Item[]; edits?: Record<string, string>; questions: string[] };

export default function ScopeSheet({ type, items, edits = {}, questions }: Props) {
  const doc = buildDoc(type, items, edits, {}, questions);
  const date = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  return (
    <>
      <button className="outline-action" onClick={() => window.print()}>🖨 Print scope sheet</button>
      {createPortal(
        <section id="scope-sheet">
          <h1>Project scope sheet</h1>
          <p className="sub">{TYPE_LABEL[doc.type]} · {date} · Draft for review. Only details the client confirmed are filled in.</p>
          <h2>Agreed so far</h2>
          <table>
            <tbody>
              {doc.fields.map((f) => (
                <tr key={f.label}>
                  <th>{f.label}</th>
                  <td>{f.value}{f.source && <small> ({f.source})</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h2>Still to settle</h2>
          <ol>{doc.questions.map((q) => <li key={q}>{q}</li>)}</ol>
          <div className="sign"><span>Client approval: ______________________</span><span>Date: ____________</span></div>
        </section>,
        document.body
      )}
    </>
  );
}