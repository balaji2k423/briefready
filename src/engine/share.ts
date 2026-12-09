/** Client answer link: questions travel in the URL fragment, which browsers never send to a server. */
export type Shared = { q: string[]; r?: string };
const PREFIX = "#reply=";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const b64 = (s: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

export function encodeQuestions(q: string[], replyTo = ""): string {
  const payload: Shared = { q: q.slice(0, 15).map((s) => s.slice(0, 300)) };
  if (EMAIL.test(replyTo)) payload.r = replyTo;
  return b64(JSON.stringify(payload));
}
export function buildReplyLink(q: string[], replyTo = ""): string {
  return window.location.origin + window.location.pathname + PREFIX + encodeQuestions(q, replyTo);
}
export function decodeQuestions(hash: string): Shared | null {
  if (!hash.startsWith(PREFIX)) return null;
  try {
    const d = JSON.parse(unb64(hash.slice(PREFIX.length)));
    if (!Array.isArray(d?.q)) return null;
    const q = d.q.filter((s: unknown) => typeof s === "string").slice(0, 15).map((s: string) => s.slice(0, 300));
    if (!q.length) return null;
    return { q, r: typeof d.r === "string" && EMAIL.test(d.r) ? d.r : undefined };
  } catch { return null; }
}
/** Answers only (no question text), so the freelancer's reply detectors never read the questions back. */
export function formatAnswers(q: string[], a: string[]): string {
  return q.map((_, i) => (a[i]?.trim() ? `Q${i + 1}: ${a[i].trim()}` : "")).filter(Boolean).join("\n");
}