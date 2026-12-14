import nodemailer from "nodemailer";

const OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const hits = new Map<string, number[]>();
let capDay = "", capCount = 0;

function limited(req: any, perMin: number, daily: number): string | null {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== capDay) { capDay = today; capCount = 0; }
  if (capCount >= daily) return "Daily limit reached. Please try again tomorrow.";
  const ip = String(req.headers?.["x-forwarded-for"] ?? "anon").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < 60_000);
  if (recent.length >= perMin) return "Too many requests. Please wait a minute.";
  recent.push(now);
  hits.set(ip, recent);
  capCount++;
  return null;
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const user = process.env.GMAIL_USER;
  const appPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!user || !appPassword) return res.status(503).json({ error: "Gmail sending is not configured. Add GMAIL_USER and GMAIL_APP_PASSWORD in Vercel." });

  const lim = limited(req, 3, 30);
  if (lim) return res.status(429).json({ error: lim });

  const { to, replyTo, subject, body, confirm } = req.body ?? {};
  if (confirm !== true) return res.status(400).json({ error: "Not confirmed by the user" });
  if (!OK.test(to ?? "")) return res.status(400).json({ error: "Enter a valid client email" });
  if (replyTo && !OK.test(replyTo)) return res.status(400).json({ error: "Your reply-to email is invalid" });
  if (!subject || !body || String(body).length > 4000) return res.status(400).json({ error: "Subject or body missing or too long" });

  try {
    const mailer = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user, pass: appPassword },
    });
    await mailer.sendMail({
      from: `BriefReady <${user}>`,
      to,
      replyTo: replyTo || undefined,
      subject: String(subject).slice(0, 150),
      text: String(body),
    });
    return res.status(200).json({ ok: true });
  } catch (error) {
    const smtp = error as { code?: string; responseCode?: number };
    if (smtp.code === "EAUTH" || smtp.responseCode === 535) {
      return res.status(502).json({ error: "Gmail rejected the app password. Check GMAIL_USER, create an app password with 2-Step Verification enabled, and update GMAIL_APP_PASSWORD in Vercel." });
    }
    return res.status(502).json({ error: "Gmail could not send this email. Check the Gmail configuration and try again." });
  }
}

