// Sends ONE email after the user clicks Send. Env: RESEND_API_KEY, FROM_EMAIL (verified sender in Resend).
const OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Best-effort abuse guard (in memory, per server instance). Stops casual credit draining.
const hits = new Map<string, number[]>();
let capDay = "", capCount = 0;
function limited(req: any, perMin: number, daily: number): string | null {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== capDay) { capDay = today; capCount = 0; }
  if (capCount >= daily) return "Daily limit reached. Please try again tomorrow.";
  const ip = String(req.headers?.["x-forwarded-for"] ?? "anon").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= perMin) return "Too many requests. Please wait a minute.";
  recent.push(now); hits.set(ip, recent); capCount++;
  return null;
}


export default async function handler(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!process.env.RESEND_API_KEY || !process.env.FROM_EMAIL) return res.status(503).json({ error: "Email is not configured. Set RESEND_API_KEY and FROM_EMAIL in Vercel." });
  const lim = limited(req, 3, 30);
  if (lim) return res.status(429).json({ error: lim });
  const { to, replyTo, subject, body, confirm } = req.body ?? {};
  if (confirm !== true) return res.status(400).json({ error: "Not confirmed by the user" });
  if (!OK.test(to ?? "")) return res.status(400).json({ error: "Enter a valid client email" });
  if (replyTo && !OK.test(replyTo)) return res.status(400).json({ error: "Your reply-to email is invalid" });
  if (!subject || !body || String(body).length > 4000) return res.status(400).json({ error: "Subject or body missing or too long" });
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: process.env.FROM_EMAIL,
        to: [to],
        reply_to: replyTo || undefined,
        subject: String(subject).slice(0, 150),
        text: String(body),
      }),
    });
    if (r.status === 401) return res.status(502).json({ error: "Resend rejected its API key. Check RESEND_API_KEY in Vercel." });
    if (r.status === 403) return res.status(502).json({ error: "Resend rejected the sender. Verify the FROM_EMAIL domain in Resend." });
    if (!r.ok) return res.status(502).json({ error: `Resend rejected this email (${r.status}). Check the sender and recipient settings.` });
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(502).json({ error: "Could not reach Resend. Check the deployment logs and try again." });
  }
}
