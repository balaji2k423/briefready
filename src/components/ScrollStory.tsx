import { useEffect, useRef } from "react";

type Status = "Confirmed" | "Unclear" | "Missing";
type Row = { item: string; quote: string; status?: Status };
type Scene = {
  no: string;
  tag: string;
  before: string;
  accent: string;
  body: string;
  bg: string;
  ink: string;
  hue: string;
  dark?: boolean;
  final?: boolean;
  card?: { title: string; rows: Row[] };
  notes: { label: string; text: string }[];
};

const scenes: Scene[] = [
  {
    no: "Nº 01", tag: "The message", before: "Vague in.", accent: "Clear out.",
    body: "Paste a client request. BriefReady reads exactly what it says, and nothing more.",
    bg: "#04201a", ink: "#f4eed8", hue: "#e3bf5a", dark: true,
    card: { title: "Pasted message", rows: [{ item: "Build a modern website quickly.", quote: "Pasted exactly as received" }] },
    notes: [{ label: "In the request", text: "“modern” · “quickly”" }, { label: "The tool reads", text: "Only the words you pasted" }],
  },
  {
    no: "Nº 02", tag: "Confirmed", before: "Only what was", accent: "said.",
    body: "If the client wrote it, it is quoted back to you word for word.",
    bg: "#063828", ink: "#e9f7ef", hue: "#5ee0a8", dark: true,
    card: { title: "Review", rows: [{ item: "Deliverable", quote: "“website”", status: "Confirmed" }] },
    notes: [{ label: "Rule", text: "No quote, no Confirmed" }, { label: "Invented points", text: "Zero" }],
  },
  {
    no: "Nº 03", tag: "Unclear", before: "Words that mean", accent: "maybe.",
    body: "“Modern”, “simple”, “ASAP”: flagged, quoted and explained.",
    bg: "#2a220b", ink: "#f8efcd", hue: "#eec65a", dark: true,
    card: { title: "Review", rows: [
      { item: "Design direction", quote: "“modern”", status: "Unclear" },
      { item: "Deadline", quote: "“quickly”", status: "Unclear" },
    ] },
    notes: [{ label: "Why unclear", text: "A style word with no example" }, { label: "Why unclear", text: "No date or number of days" }],
  },
  {
    no: "Nº 04", tag: "Missing", before: "What nobody", accent: "decided.",
    body: "Pages, features, content, done. Listed as “To be confirmed”, never guessed.",
    bg: "#03130e", ink: "#d9eadf", hue: "#8fd1b4", dark: true,
    card: { title: "Review", rows: [
      { item: "Pages", quote: "Not stated", status: "Missing" },
      { item: "Features", quote: "Not stated", status: "Missing" },
      { item: "Content", quote: "Not stated", status: "Missing" },
      { item: "Definition of done", quote: "Not stated", status: "Missing" },
    ] },
    notes: [{ label: "In the brief", text: "To be confirmed" }, { label: "Assumptions", text: "None" }],
  },
  {
    no: "Nº 05", tag: "The questions", before: "Ask once,", accent: "get answers.",
    body: "A short list, most important first. Copy it, or open it in email or WhatsApp.",
    bg: "#0a4a38", ink: "#f6efd5", hue: "#f0cd6a", dark: true,
    card: { title: "Questions for the client", rows: [
      { item: "1. How many pages do you need?", quote: "Blocks the work" },
      { item: "2. By what date must it be live?", quote: "Affects schedule" },
      { item: "3. Who provides text and images?", quote: "Blocks the work" },
    ] },
    notes: [{ label: "Order", text: "Blocks work → price → nice to settle" }, { label: "Send", text: "Email · WhatsApp · Copy" }],
  },
  {
    no: "Nº 06", tag: "Your turn", before: "What will you", accent: "ask?",
    body: "Your text stays in your browser. Nothing is sent unless you send it.",
    bg: "#f5edd3", ink: "#062418", hue: "#0b7a56", final: true,
    notes: [],
  },
];

const N = scenes.length;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const badge: Record<Status, { icon: string; light: string; dark: string }> = {
  Confirmed: { icon: "✓", light: "bg-emerald-100 text-emerald-900", dark: "bg-emerald-400/15 text-emerald-300" },
  Unclear: { icon: "?", light: "bg-amber-100 text-amber-900", dark: "bg-amber-400/15 text-amber-300" },
  Missing: { icon: "✕", light: "bg-rose-100 text-rose-900", dark: "bg-slate-300/10 text-slate-300" },
};

function Card({ scene }: { scene: Scene }) {
  if (!scene.card) return null;
  return (
    <div
      data-card
      className={`w-full max-w-sm rounded-2xl border p-5 shadow-2xl backdrop-blur-md ${
        scene.dark ? "border-[#e3bf5a]/30 bg-white/10" : "border-black/10 bg-white/55"
      }`}
    >
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] opacity-60">{scene.card.title}</p>
      <ul className="mt-3 divide-y divide-current/10">
        {scene.card.rows.map((r) => (
          <li key={r.item} className="flex items-center justify-between gap-3 py-3">
            <div>
              <p className="text-sm font-medium">{r.item}</p>
              <p className="text-xs opacity-65">{r.quote}</p>
            </div>
            {r.status && (
              <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                scene.dark ? badge[r.status].dark : badge[r.status].light
              }`}>
                <span aria-hidden>{badge[r.status].icon}</span>
                {r.status}
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ScrollStory() {
  const wrapRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const navRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current!;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const words = ["modern", "ASAP", "simple", "quickly", "clean", "?", "soon", "nice"];
    const parts = Array.from({ length: reduce ? 0 : 55 }, () => ({
      x: Math.random(), y: Math.random(),
      vx: (Math.random() - 0.5) * 0.0006, vy: 0.0003 + Math.random() * 0.0006,
      r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.02,
      s: 14 + Math.random() * 24, w: words[Math.floor(Math.random() * words.length)],
    }));

    let x = 0, w = 0, h = 0, raf = 0;

    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = w + "px"; canvas.style.height = h + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const onScroll = () => {
      const total = wrap.offsetHeight - window.innerHeight;
      const prog = clamp(-wrap.getBoundingClientRect().top / total);
      x = prog * N;
    };

    const frame = () => {
      const idx = Math.min(N - 1, Math.floor(x));

      scenes.forEach((_, i) => {
        const el = layers.current[i];
        if (!el) return;
        const local = clamp(x - (i + 0.5), -0.6, 0.6);
        let op = clamp((0.62 - Math.abs(local)) / 0.24);
        if (i === 0 && x < 0.5) op = 1;
        if (i === N - 1 && x > N - 0.5) op = 1;
        el.style.opacity = String(op);
        el.style.visibility = op < 0.01 ? "hidden" : "visible";
        el.style.pointerEvents = op > 0.5 ? "auto" : "none";
        const t = el.querySelector<HTMLElement>("[data-text]");
        const c = el.querySelector<HTMLElement>("[data-card]");
        if (t) t.style.transform = `translateY(${local * -50}px)`;
        if (c) c.style.transform =
          `perspective(900px) rotateY(${local * -35}deg) rotateX(${local * 10}deg) translateY(${local * -60}px)`;
      });

      if (navRef.current) navRef.current.style.color = scenes[idx].ink;
      if (counterRef.current)
        counterRef.current.textContent = `${String(idx + 1).padStart(2, "0")} / ${String(N).padStart(2, "0")}`;

      // particles: calm normally, a burst near scene boundaries
      const nearest = Math.round(x);
      const burst = nearest >= 1 && nearest <= N - 1 ? 1 - clamp(Math.abs(x - nearest) / 0.22) : 0;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = scenes[idx].hue;
      for (const p of parts) {
        const speed = 1 + 14 * burst;
        p.x += p.vx * speed; p.y += p.vy * speed; p.r += p.vr * speed;
        if (p.y > 1.1) { p.y = -0.1; p.x = Math.random(); }
        if (p.x > 1.1) p.x = -0.1;
        if (p.x < -0.1) p.x = 1.1;
        ctx.save();
        ctx.globalAlpha = 0.1 + 0.7 * burst;
        ctx.translate(p.x * w, p.y * h);
        ctx.rotate(p.r);
        ctx.font = `italic ${p.s}px "Instrument Serif", Georgia, serif`;
        ctx.fillText(p.w, 0, 0);
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };

    resize(); onScroll(); frame();
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <section id="story" ref={wrapRef} style={{ height: `${N * 110}vh` }} className="relative">
      <div className="sticky top-0 h-screen overflow-hidden">
        {scenes.map((s, i) => (
          <div
            key={s.no}
            ref={(el) => { layers.current[i] = el; }}
            className="absolute inset-0"
            style={{ background: s.bg, color: s.ink }}
          >
            {s.final ? (
              <div data-text className="flex h-full flex-col items-center justify-center px-6 text-center">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] opacity-60">{s.no} — {s.tag}</p>
                <h2 className="mt-4 font-display text-[clamp(3rem,10vw,9rem)] uppercase leading-[0.92] tracking-tight">
                  {s.before}
                  <br />
                  <em className="normal-case" style={{ color: s.hue }}>{s.accent}</em>
                </h2>
                <p className="mt-6 max-w-md opacity-80">{s.body}</p>
                <a
                  href="#tool"
                  className="mt-8 inline-flex items-center gap-3 rounded-full border border-current px-7 py-3 font-mono text-xs uppercase tracking-[0.18em] hover:bg-[#0b7a56] hover:text-[#f5edd3] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0b7a56]"
                >
                  Paste your request <span aria-hidden>→</span>
                </a>
              </div>
            ) : (
              <div className="mx-auto grid h-full max-w-7xl items-center gap-6 px-6 pb-16 pt-24 md:grid-cols-[1.2fr_1fr_0.7fr]">
                <div data-text>
                  <p className="font-mono text-[11px] uppercase tracking-[0.2em] opacity-60">{s.no} — {s.tag}</p>
                  <h2 className="mt-4 font-display text-[clamp(2.6rem,7vw,6.5rem)] uppercase leading-[0.95] tracking-tight">
                    {s.before}
                    <br />
                    <em className="normal-case" style={{ color: s.hue }}>{s.accent}</em>
                  </h2>
                  <p className="mt-5 max-w-sm text-sm opacity-80 md:text-base">{s.body}</p>
                  {i === 0 && (
                    <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.2em] opacity-60">Scroll ↓</p>
                  )}
                </div>
                <div className="flex justify-center"><Card scene={s} /></div>
                <ul className="hidden space-y-6 md:block">
                  {s.notes.map((n) => (
                    <li key={n.label + n.text} className="border-l border-current/30 pl-4">
                      <p className="font-mono text-[10px] uppercase tracking-[0.2em] opacity-55">{n.label}</p>
                      <p className="mt-1 text-sm">{n.text}</p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}

        <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 z-20" />

        <div ref={navRef} className="absolute inset-x-0 top-0 z-30 flex items-center justify-between px-6 py-5">
          <a href="#story" className="font-mono text-xs uppercase tracking-[0.25em]">BriefReady</a>
          <span ref={counterRef} className="font-mono text-xs tracking-[0.2em]" />
          <a href="#tool" className="rounded-full border border-current px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.18em] focus:outline-none focus-visible:ring-2 focus-visible:ring-current">
            Try it
          </a>
        </div>
      </div>
    </section>
  );
}