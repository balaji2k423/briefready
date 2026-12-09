import type { Item } from "./analyse";

/** AI findings are accepted ONLY if the quote is an exact slice of the pasted text. */
export type AiFinding = { quote: string; label: string; reason: string; question: string; start: number; end: number };

export function verifyAi(text: string, raw: unknown): AiFinding[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const out: AiFinding[] = [];
  for (const f of raw) {
    const quote = typeof f?.quote === "string" ? f.quote : "";
    const start = quote.length >= 3 ? text.indexOf(quote) : -1;
    if (start < 0 || seen.has(start)) continue; // invented or duplicate: dropped
    seen.add(start);
    out.push({
      quote, start, end: start + quote.length,
      label: String(f.label ?? "AI note").slice(0, 40),
      reason: String(f.reason ?? "").slice(0, 160),
      question: String(f.question ?? "").slice(0, 200),
    });
  }
  return out;
}

/** 0-100: confirmed counts fully, unclear half. */
export function clarityScore(items: Item[]): number {
  if (!items.length) return 0;
  const pts = items.reduce((s, i) => s + (i.status === "confirmed" ? 1 : i.status === "unclear" ? 0.5 : 0), 0);
  return Math.round((pts / items.length) * 100);
}

export type Clash = { a: string; b: string; note: string };
const PAIRS: [RegExp, RegExp, string][] = [
  [/\b(?:cheap(?:ly)?|affordable|low[- ]cost|budget[- ]friendly)\b/i, /\b(?:premium|high[- ]end|luxury|top[- ]notch)\b/i, "Low cost and premium quality pull in different directions."],
  [/\b(?:asap|urgent(?:ly)?|quick(?:ly)?|rush)\b/i, /\b(?:perfect|flawless|comprehensive|every feature|all (?:the )?features)\b/i, "A rush deadline and a very large scope rarely fit together."],
  [/\b(?:simple|minimal(?:ist)?|basic)\b/i, /\b(?:full(?:y)?[- ]featured|all (?:the )?features|advanced|complete)\b/i, "“Simple” and “full-featured” disagree."],
];
export function contradictions(text: string): Clash[] {
  const out: Clash[] = [];
  for (const [x, y, note] of PAIRS) {
    const a = x.exec(text), b = y.exec(text);
    if (a && b) out.push({ a: a[0], b: b[0], note });
  }
  return out;
}