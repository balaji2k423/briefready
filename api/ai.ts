const GEMINI_MODELS = [process.env.GEMINI_MODEL, "gemini-flash-latest", "gemini-2.5-flash", "gemini-2.0-flash"].filter(Boolean) as string[];
const TIMEOUT_MS = 7_500;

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


async function callAi(system: string, user: string): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    if (process.env.GROQ_API_KEY) {
      const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${process.env.GROQ_API_KEY}` },
        body: JSON.stringify({
          model,
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
          response_format: { type: "json_object" },
          reasoning_effort: "low",
          reasoning_format: "hidden",
          max_completion_tokens: 1200,
          temperature: 0.2,
        }),
        signal: controller.signal,
      });
      if (!r.ok) throw new Error(`Groq AI service returned ${r.status}: ${(await r.text()).slice(0, 200)}`);
      const data = await r.json();
      const raw: string = data.choices?.[0]?.message?.content ?? "{}";
      return JSON.parse(raw);
    }

    if (!process.env.GEMINI_API_KEY) throw new Error("AI is not configured. Add GROQ_API_KEY in Vercel.");
    let last = "AI request failed";
    for (const model of GEMINI_MODELS) {
      const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: { responseMimeType: "application/json", maxOutputTokens: 1200, temperature: 0.2 },
        }),
        signal: controller.signal,
      });
      if (r.ok) {
        const data = await r.json();
        const raw: string = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
        return JSON.parse(raw.replace(/```json|```/g, "").trim());
      }
      last = `AI service returned ${r.status} (${model}): ${(await r.text()).slice(0, 200)}`;
      if (r.status !== 404) break;
    }
    throw new Error(last);
  } catch (error) {
    if (controller.signal.aborted) throw new Error("AI request timed out. Please try again.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

const GAPS = `You review a client's project request for a freelancer.
Return ONLY JSON: {"findings":[{"quote":string,"label":string,"reason":string,"question":string}]}.
Use the request and existing checklist to find important unanswered scope details a freelancer needs before estimating or starting (for example audience, required content/data, integrations, approval, launch, and ownership).
Rules: "quote" must be copied character for character from the request (3-80 chars) and must anchor a real phrase in it.
Do not repeat anything covered by "known". Do not ask about details already explicit in the request. Max 5, prioritize consequential gaps, and return [] when the request is too specific to reveal additional gaps.
"question" is one short, neutral question for the client. Never assume an answer or invent facts. No markdown.`;

const EMAIL = `You draft a polite email from a freelancer to a client.
Return ONLY JSON: {"subject":string,"body":string}.
Rules: body = short greeting, one friendly sentence, the numbered questions copied EXACTLY as given, a thanks line.
Add no facts, prices, dates or promises. Under 180 words.`;

const TRANSLATE = `Translate the client's message into English faithfully.
Return ONLY JSON: {"language":string,"english":string}.
Do not add, remove, summarise or improve anything. Keep numbers, names and amounts exactly.`;

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const lim = limited(req, 6, 300);
  if (lim) return res.status(429).json({ error: lim });
  if (!process.env.GROQ_API_KEY && !process.env.GEMINI_API_KEY) return res.status(500).json({ error: "AI is not configured. Add GROQ_API_KEY in Vercel." });
  try {
    const { mode, text, known, questions, sender } = req.body ?? {};
    if (mode === "gaps") {
      const out = await callAi(GAPS, JSON.stringify({ request: String(text ?? "").slice(0, 4000), known: (known ?? []).slice(0, 30) }));
      return res.status(200).json({ findings: Array.isArray(out.findings) ? out.findings.slice(0, 5) : [] });
    }
    if (mode === "email") {
      const out = await callAi(EMAIL, JSON.stringify({ questions: (questions ?? []).slice(0, 12), sender: String(sender ?? "").slice(0, 60) }));
      return res.status(200).json({ subject: String(out.subject ?? ""), body: String(out.body ?? "") });
    }
    if (mode === "translate") {
      const out = await callAi(TRANSLATE, JSON.stringify({ message: String(text ?? "").slice(0, 4000) }));
      return res.status(200).json({ language: String(out.language ?? "unknown").slice(0, 30), english: String(out.english ?? "") });
    }
    return res.status(400).json({ error: "Unknown mode" });
  } catch (e: any) {
    console.error("api/ai failed:", e);
    return res.status(502).json({ error: e.message ?? "AI failed" });
  }
}

