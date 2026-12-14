import Reveal from "./Reveal";

type Status = "Confirmed" | "Unclear" | "Missing";

const badge: Record<Status, { icon: string; cls: string }> = {
  Confirmed: { icon: "✓", cls: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/30" },
  Unclear: { icon: "?", cls: "bg-amber-400/10 text-amber-300 ring-amber-400/30" },
  Missing: { icon: "✕", cls: "bg-rose-400/10 text-rose-300 ring-rose-400/30" },
};

function Badge({ status }: { status: Status }) {
  const b = badge[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${b.cls}`}>
      <span aria-hidden>{b.icon}</span>
      {status}
    </span>
  );
}

const demoRows: { item: string; status: Status; quote: string }[] = [
  { item: "Deliverable", status: "Confirmed", quote: "“website”" },
  { item: "Design direction", status: "Unclear", quote: "“modern”" },
  { item: "Deadline", status: "Unclear", quote: "“quickly”" },
  { item: "Pages", status: "Missing", quote: "Not stated" },
];

const steps = [
  { n: "01", title: "Paste", text: "Drop in the client's message exactly as it arrived." },
  { n: "02", title: "Review", text: "See every point marked Confirmed, Unclear or Missing, with the client's own words quoted." },
  { n: "03", title: "Edit", text: "Fix labels, tweak the brief and checklist. You stay in control." },
  { n: "04", title: "Ask", text: "Copy a short, prioritised list of questions and send it back." },
];

const features = [
  { title: "Nothing invented", text: "Every Confirmed point quotes the request. Gaps read “To be confirmed”." },
  { title: "Vague words flagged", text: "“Modern”, “simple” and “ASAP” are caught and explained." },
  { title: "Local by default", text: "Core analysis stays in your browser. Optional AI and email actions send selected text to their service." },
  { title: "Questions that get answers", text: "Short, ordered by what blocks the work first." },
  { title: "Fully editable", text: "Change any label or line before you copy or download." },
  { title: "Accessible", text: "Status shown by text and icon, keyboard friendly, works on phones." },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-[#0a0c14] text-slate-200 antialiased">
      {/* Glow background */}
      <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[500px] w-[800px] -translate-x-1/2 rounded-full bg-indigo-600/20 blur-[120px]" />
        <div className="absolute top-1/2 -right-40 h-[400px] w-[400px] rounded-full bg-cyan-500/10 blur-[120px]" />
      </div>

      {/* Nav */}
      <header className="sticky top-0 z-20 border-b border-white/5 bg-[#0a0c14]/70 backdrop-blur">
        <nav className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <a href="#top" className="text-lg font-semibold tracking-tight text-white">
            Brief<span className="text-indigo-400">Ready</span>
          </a>
          <div className="hidden gap-8 text-sm text-slate-300 sm:flex">
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#features" className="hover:text-white">Features</a>
          </div>
          <a href="#tool" className="rounded-full bg-indigo-500 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
            Try it now
          </a>
        </nav>
      </header>

      <main id="top" className="relative z-10">
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-24 pt-20 lg:grid-cols-2">
          <Reveal>
            <p className="mb-4 inline-block rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-300">
              For freelancers and small teams
            </p>
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-white sm:text-6xl">
              Turn vague requests into{" "}
              <span className="bg-gradient-to-r from-indigo-400 to-cyan-300 bg-clip-text text-transparent">
                clear briefs
              </span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-slate-300">
              Paste a client message. See what is confirmed, what is unclear and what is missing,
              then send the right questions. No guessing, no invented details.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <a href="#tool" className="rounded-full bg-indigo-500 px-6 py-3 font-medium text-white hover:bg-indigo-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
                Paste a request
              </a>
              <a href="#how" className="rounded-full border border-white/15 px-6 py-3 font-medium text-white hover:bg-white/5">
                See how it works
              </a>
            </div>
          </Reveal>

          {/* Demo card */}
          <Reveal delay={150}>
            <div className="float rounded-2xl border border-white/10 bg-white/[0.04] p-5 shadow-2xl shadow-indigo-900/30 backdrop-blur">
              <p className="text-xs uppercase tracking-wider text-slate-400">Client request</p>
              <p className="mt-2 rounded-lg bg-black/30 p-3 text-slate-100">
                Build a <mark className="rounded bg-amber-400/20 px-1 text-amber-200">modern</mark>{" "}
                <mark className="rounded bg-emerald-400/20 px-1 text-emerald-200">website</mark>{" "}
                <mark className="rounded bg-amber-400/20 px-1 text-amber-200">quickly</mark>.
              </p>
              <ul className="mt-4 divide-y divide-white/5">
                {demoRows.map((r) => (
                  <li key={r.item} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-medium text-white">{r.item}</p>
                      <p className="text-xs text-slate-400">{r.quote}</p>
                    </div>
                    <Badge status={r.status} />
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </section>

        {/* How it works */}
        <section id="how" className="mx-auto max-w-6xl px-5 py-20">
          <Reveal>
            <h2 className="text-3xl font-bold text-white sm:text-4xl">How it works</h2>
            <p className="mt-3 max-w-2xl text-slate-300">Four steps from a messy message to a clear brief.</p>
          </Reveal>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <Reveal key={s.n} delay={i * 100}>
                <div className="h-full rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                  <span className="text-sm font-semibold text-indigo-400">{s.n}</span>
                  <h3 className="mt-2 text-xl font-semibold text-white">{s.title}</h3>
                  <p className="mt-2 text-sm text-slate-300">{s.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Features */}
        <section id="features" className="mx-auto max-w-6xl px-5 py-20">
          <Reveal>
            <h2 className="text-3xl font-bold text-white sm:text-4xl">Built to be trusted</h2>
          </Reveal>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 100}>
                <div className="h-full rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent p-6 transition hover:-translate-y-1 hover:border-indigo-400/40">
                  <h3 className="text-lg font-semibold text-white">{f.title}</h3>
                  <p className="mt-2 text-sm text-slate-300">{f.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Tool slot: put your real app here */}
        <section id="tool" className="mx-auto max-w-6xl px-5 py-24">
          <Reveal>
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 sm:p-10">
              <h2 className="text-3xl font-bold text-white">Paste your request</h2>
              <p className="mt-2 text-slate-300">Your text stays in this browser.</p>
              {/* TODO: replace with <BriefTool /> */}
              <label htmlFor="req" className="mt-6 block text-sm text-slate-300">Client request</label>
              <textarea
                id="req"
                rows={6}
                maxLength={10000}
                placeholder="e.g. Build a modern website quickly."
                className="mt-2 w-full rounded-xl border border-white/10 bg-black/30 p-4 text-slate-100 placeholder:text-slate-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              />
              <button className="mt-4 rounded-full bg-indigo-500 px-6 py-3 font-medium text-white hover:bg-indigo-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-white">
                Analyse request
              </button>
            </div>
          </Reveal>
        </section>
      </main>

      <footer className="relative z-10 border-t border-white/5 py-8 text-center text-sm text-slate-400">
        BriefReady · Draft briefs only, always review before sending.
      </footer>
    </div>
  );
}
