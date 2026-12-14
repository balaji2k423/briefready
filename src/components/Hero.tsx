import "../hero.css";

const HERO_IMAGE = `${import.meta.env.BASE_URL}images.jpg`;
const steps = [
  { n: "01", title: "Paste", text: "Drop in the client's message exactly as it arrived." },
  { n: "02", title: "Review", text: "Every point is marked Confirmed, Unclear or Missing, with the client's own words quoted." },
  { n: "03", title: "Edit", text: "Fix labels and tweak the brief and checklist. You stay in control." },
  { n: "04", title: "Ask", text: "Copy a short, prioritised list of questions and send it back." },
];

const features = [
  { icon: "✦", title: "Nothing invented", text: "Every Confirmed point quotes the request. Gaps read “To be confirmed”." },
  { icon: "◎", title: "Vague words flagged", text: "“Modern”, “simple” and “ASAP” are caught and explained." },
  { icon: "◈", title: "Local by default", text: "Core analysis stays in your browser. Optional AI and email actions send selected text to their service." },
  { icon: "❖", title: "Questions that get answers", text: "Short, and ordered by what blocks the work first." },
  { icon: "✎", title: "Fully editable", text: "Change any label or line before you copy or download." },
  { icon: "◐", title: "Accessible", text: "Status shown by text and icon, keyboard friendly, works on phones." },
];

const stats = [
  { icon: "🛡", big: "0", small: "Invented details" },
  { icon: "❝", big: "100%", small: "Claims quoted" },
  { icon: "🔒", big: "Browser", small: "Analysis runs here" },
];

export default function Hero() {
  return (
    <div id="top" className="site-top">
      <section className="hero">
        <img className="hero-img" src={HERO_IMAGE} alt="" aria-hidden="true" fetchPriority="high" />
        <div className="hero-tint" />

        <header className="site-nav">
          <nav>
            <a href="#top" className="brand">Brief<span>Ready</span></a>
            <div className="nav-links">
              <a href="#top" className="on">Home</a>
              <a href="#how">How it works</a>
              <a href="#features">Features</a>
              <a href="#tool">Workspace</a>
            </div>
            <div className="nav-actions">
              <a href="#how" className="btn-white">See how</a>
              <a href="#tool" className="btn-green">Try it now</a>
            </div>
          </nav>
        </header>

        <div className="hero-inner">
          <p className="pill"><span aria-hidden="true">🍃</span> Clear briefs, no guesswork</p>
          <h1>
            <span>Turn Vague Requests</span>
            <span className="gold">Into Clear Briefs</span>
            <span>Before You Quote</span>
          </h1>
          <p className="lede">
            Paste a client message and see exactly what is confirmed, what is unclear and what is
            missing. Then send the right questions, with no invented details.
          </p>
          <div className="hero-actions">
            <a href="#tool" className="btn-green big">Paste a request <span aria-hidden="true">→</span></a>
            <a href="#how" className="btn-ghost big">How it works</a>
          </div>

          <ul className="stats">
            {stats.map((s) => (
              <li key={s.small}>
                <span className="stat-icon" aria-hidden="true">{s.icon}</span>
                <span><strong>{s.big}</strong><small>{s.small}</small></span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="how" className="band">
        <div className="band-head">
          <p className="kicker">How it works</p>
          <h2>Four steps from a messy message to a <em>clear brief.</em></h2>
        </div>
        <div className="steps">
          {steps.map((s) => (
            <article key={s.n} className="step">
              <span className="step-n">{s.n}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="features" className="band">
        <div className="band-head">
          <p className="kicker">Why you can trust it</p>
          <h2>Built to be <em>trusted.</em></h2>
        </div>
        <div className="features">
          {features.map((f) => (
            <article key={f.title} className="feature">
              <span className="f-icon" aria-hidden="true">{f.icon}</span>
              <h3>{f.title}</h3>
              <p>{f.text}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
