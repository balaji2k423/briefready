export const MAX_CHARS = 10000;

export type Status = "confirmed" | "unclear" | "missing";
export type ProjectType = "website" | "app" | "design" | "content" | "general";
export type Priority = 1 | 2 | 3;

export const PRIORITY_LABEL: Record<Priority, string> = {
  1: "Blocks the work",
  2: "Affects price or schedule",
  3: "Nice to settle",
};
export const TYPE_LABEL: Record<ProjectType, string> = {
  website: "Website",
  app: "App or software",
  design: "Design work",
  content: "Written content",
  general: "General project",
};

export type Item = {
  id: string;
  label: string;
  status: Status;
  priority: Priority;
  quote: string; // exact slice of the source text ("" when missing)
  start: number;
  end: number;
  reason: string;
  question: string;
  source: "request" | "reply";
};
export type Analysis = { text: string; type: ProjectType; items: Item[]; notice?: string };

type Vague = { re: RegExp; reason: string };
type Spec = {
  id: string;
  label: string;
  priority: Priority;
  detect: RegExp[];
  vague: Vague[];
  missing: string;
  ask: (quote?: string) => string;
};

/* ---------- word lists and patterns ---------- */
const NUM = "\\d+|one|two|three|four|five|six|seven|eight|nine|ten|single";
const MONTHS =
  "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const PROV = "text|copy|content|images?|photos?|pictures?|logo|assets?|materials?|branding|videos?";
const q = (s?: string) => (s ? `“${s}”` : "this");

const STYLE: Vague[] = [
  {
    re: /\b(?:modern|clean|simple|sleek|minimal(?:ist)?|professional|nice|beautiful|attractive|fresh|cool|creative|stylish|elegant|catchy|premium|polished)\b/i,
    reason: "A style word with no example or reference.",
  },
];
const STYLE_DETECT = [
  /https?:\/\/\S+/i,
  /\b(?:similar to|inspired by|in the style of|looks? like|same style as)\s+\S+(?:\s\S+)?/i,
  /\bbrand (?:colou?rs?|guidelines?|guide)\b/i,
  /#[0-9a-f]{6}\b/i,
  /\b(?:dark|light) (?:mode|theme)\b/i,
  /\b(?:figma|mock-?ups?|wireframes?)\b/i,
];
const REVISIONS = new RegExp(`\\b(?:${NUM})\\s+(?:rounds?|revisions?|changes|concepts?|options?|variations?)\\b`, "i");

const S = {
  deliverable: {
    id: "deliverable", label: "Deliverable", priority: 1, detect: [],
    vague: [{ re: /\b(?:build|make|create|develop|design|write|need|want)\s+(?:an?\s+|the\s+|my\s+|our\s+)?[\w-]+(?:\s+[\w-]+)?/i, reason: "An action is stated, but the thing to deliver is not clearly named." }],
    missing: "No deliverable was named.",
    ask: () => "What exactly should be delivered at the end?",
  },
  pages: {
    id: "pages", label: "Pages or screens", priority: 1,
    detect: [
      new RegExp(`\\b(?:${NUM})[- ]?pages?\\b`, "i"),
      /\b(?:home|about(?: us)?|contact(?: us)?|pricing|services?|portfolio|gallery|blog|faq|menu|product|team)\s+page\b/i,
    ],
    vague: [{ re: /\b(?:multi[- ]?page|few pages|several pages|some pages|many pages|a couple of pages)\b/i, reason: "The number of pages is not stated." }],
    missing: "Number and type of pages not stated.",
    ask: () => "How many pages do you need, and what should each one contain?",
  },
  features: {
    id: "features", label: "Features", priority: 1,
    detect: [
      /\b(?:no|without|do not need|don't need|exclude)\s+(?:any\s+)?(?:log ?in|sign[- ]?(?:in|up)|registration|user accounts?|profiles?)\b/i,
      /\b(?:log ?in|sign[- ]?(?:in|up)|registration|checkout|payments?|online (?:booking|ordering)|booking|reservations?|contact form|newsletter|search|cart|admin (?:panel|dashboard)|chat|comments?|notifications?|reviews?|gallery|map|multi[- ]language|user accounts?|profiles?|wishlist|filters?)\b/i,
    ],
    vague: [{ re: /\b(?:user[- ]friendly|easy to use|interactive|dynamic|functional|full(?:y)?[- ]featured|all (?:the )?features|basic|complete|advanced|smart|powerful)\b/i, reason: "A general quality word, not a function." }],
    missing: "No functions were specified.",
    ask: (x) => x ? `What should ${q(x)} mean in practice? Please list what users should be able to do.` : "What should users be able to do (for example send a message, book, sign in, or pay online)?",
  },
  content: {
    id: "content", label: "Content and assets", priority: 1,
    detect: [
      new RegExp(`\\b(?:i|we)(?:'ll|\\s+will|\\s+can|\\s+shall|\\s+have|\\s+already\\s+have)?\\s*(?:provide|supply|send|give|write|have|own)s?\\b[^.\\n]{0,40}\\b(?:${PROV})\\b`, "i"),
      new RegExp(`\\b(?:${PROV})\\b[^.\\n]{0,30}\\b(?:ready|attached|provided|supplied|included|from me|from us)\\b`, "i"),
      new RegExp(`\\byou(?:'ll|\\s+will|\\s+should|\\s+can)?\\s+(?:write|source|create|take|shoot)\\b[^.\\n]{0,30}\\b(?:${PROV})\\b`, "i"),
    ],
    vague: [{ re: new RegExp(`\\b(?:${PROV})\\b`, "i"), reason: "Content is mentioned, but who provides it is not stated." }],
    missing: "Content ownership was not stated.",
    ask: () => "Who will provide the text, images and logo?",
  },
  design: {
    id: "design", label: "Design direction", priority: 3, detect: STYLE_DETECT, vague: STYLE,
    missing: "No style direction was given.",
    ask: (x) => x ? `What does ${q(x)} mean to you? Can you share two or three examples you like?` : "Can you share two or three examples (sites, apps or designs) whose style you like?",
  },
  style: {
    id: "style", label: "Style direction", priority: 3, detect: STYLE_DETECT, vague: STYLE,
    missing: "No style direction was given.",
    ask: (x) => x ? `What does ${q(x)} mean to you? Can you share two or three examples you like?` : "Can you share two or three examples whose style you like?",
  },
  deadline: {
    id: "deadline", label: "Deadline", priority: 2,
    detect: [
      new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTHS})\\b(?:\\s+\\d{4})?`, "i"),
      new RegExp(`\\b(?:${MONTHS})\\.?\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?`, "i"),
      /\b\d{4}-\d{2}-\d{2}\b/,
      /\b\d{1,2}[/.]\d{1,2}[/.]\d{2,4}\b/,
      /\b(?:within|in|after)\s+(?:\d+|one|two|three|four|five|six|seven|ten|a|an)\s+(?:business\s+)?(?:hours?|days?|weeks?|months?)\b/i,
      /\bby\s+(?:next\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
    ],
    vague: [
      { re: /\b(?:asap|as soon as possible|quick(?:ly)?|soon|urgent(?:ly)?|fast|rush|immediately|right away|at the earliest)\b/i, reason: "No calendar date or number of days was stated." },
      { re: /\b(?:today|tomorrow|tonight|this week|next week|next month|end of (?:the )?(?:week|month)|by the weekend)\b/i, reason: "Relative timing; the exact date is not stated." },
    ],
    missing: "No deadline was stated.",
    ask: (x) => x ? `By what date must this be ready? ${q(x)} can mean different things to different people.` : "By what date must this be delivered?",
  },
  budget: {
    id: "budget", label: "Budget", priority: 2,
    detect: [
      /[₹$€£]\s?\d[\d,]*(?:\.\d+)?\s?(?:k|lakhs?|m)?/i,
      /\b\d[\d,.]*\s?(?:k|lakhs?)?\s?(?:usd|inr|eur|gbp|rs\.?|rupees|dollars|euros)\b/i,
      /\bbudget\s+(?:is|of|:)\s*[^.\n]{0,30}\d/i,
    ],
    vague: [
      { re: /\b(?:cheap(?:ly)?|affordable|low[- ]cost|inexpensive|budget[- ]friendly|reasonable (?:price|rate)|not (?:too )?expensive)\b/i, reason: "Cost wording with no amount." },
      { re: /\bbudget\b/i, reason: "A budget is mentioned, but no amount is stated." },
    ],
    missing: "No budget was stated.",
    ask: () => "What budget range should I work within?",
  },
  done: {
    id: "done", label: "Definition of done", priority: 2,
    detect: [/\b(?:accept(?:ance)?(?: criteria)?|done when|complete when|considered (?:done|complete)|sign[- ]?off|approved by|success (?:means|metric|criteria)|passes? (?:all )?tests?)\b[^.!?;\n]{4,120}/i],
    vague: [{ re: /\b(?:works? (?:well|perfectly|properly)|good quality|high quality|high[- ]end|perfect|top[- ]notch|flawless)\b/i, reason: "Quality wording with no way to test it." }],
    missing: "No acceptance criteria were stated.",
    ask: () => "How will we both know the work is finished and accepted?",
  },
  techWeb: {
    id: "tech", label: "Platform and hosting", priority: 2,
    detect: [/\b(?:wordpress|shopify|wix|squarespace|webflow|react|next\.?js|vue|angular|django|laravel|php|html|static site)\b/i],
    vague: [{ re: /\b(?:hosting|domain|cms|seo|server)\b/i, reason: "Mentioned, but the platform or who sets it up is not stated." }],
    missing: "Platform, hosting and domain were not stated.",
    ask: () => "Do you have a preferred platform, and who will handle hosting and the domain?",
  },
  techApp: {
    id: "tech", label: "Integrations and tech", priority: 2,
    detect: [/\b(?:api|database|firebase|supabase|stripe|razorpay|paypal|google (?:login|maps)|oauth|aws|django|node|react native|flutter|swift|kotlin)\b/i],
    vague: [{ re: /\b(?:backend|server|integrations?|sync|cloud)\b/i, reason: "Technical needs are mentioned but not specified." }],
    missing: "No technical needs or integrations were stated.",
    ask: () => "Which services or systems must it connect to (payments, login, maps, existing data)?",
  },
  platform: {
    id: "platform", label: "Platforms", priority: 1,
    detect: [/(?:android\s+(?:and|&)\s+(?:ios|iphone)|(?:ios|iphone)\s+(?:and|&)\s+android)\b/i, /\b(?:ios|android|iphone|web app|pwa|flutter|react native|cross[- ]platform|desktop)\b/i],
    vague: [{ re: /\b(?:mobile|phone)\b/i, reason: "Mobile is stated, but not which platforms." }],
    missing: "Target platforms were not stated.",
    ask: () => "Which platforms must it run on: iPhone, Android, web, or all of them?",
  },
  format: {
    id: "format", label: "Format and size", priority: 1,
    detect: [/\b\d{2,4}\s?[x×]\s?\d{2,4}\b|\b(?:png|svg|pdf|jpe?g|psd|eps)\b|\b(?:a[3-6]|letter|square|print|digital|social media)\b/i],
    vague: [{ re: /\b(?:size|format|dimensions)\b/i, reason: "Mentioned, but not specified." }],
    missing: "File format, size and use were not stated.",
    ask: () => "Where will this be used (print, social media, web), and what size and file formats do you need?",
  },
  brandinfo: {
    id: "brand", label: "Brand details", priority: 1,
    detect: [/\bbrand (?:colou?rs?|guidelines?|name)\b|#[0-9a-f]{6}\b|\b(?:tagline|slogan|company name|business name)\b|["“][^"”]{2,40}["”]/i],
    vague: [{ re: /\bcolou?rs?\b/i, reason: "Colours are mentioned but not specified." }],
    missing: "Name, colours and text were not stated.",
    ask: () => "What are the business name, colours and any text that must appear?",
  },
  rounds: {
    id: "rounds", label: "Revisions", priority: 2, detect: [REVISIONS],
    vague: [{ re: /\b(?:revisions?|changes|edits?|tweaks?|unlimited)\b/i, reason: "Revisions are mentioned, but how many is not stated." }],
    missing: "The number of revision rounds was not stated.",
    ask: () => "How many rounds of changes are included?",
  },
  topic: {
    id: "topic", label: "Topic", priority: 1,
    detect: [/\b(?:about|regarding|on the topic of|covering|focus(?:ed)? on)\s+[^.,;\n]{3,60}/i],
    vague: [{ re: /\b(?:topics?|subjects?|niche|industry)\b/i, reason: "A topic is mentioned but not named." }],
    missing: "The subject was not stated.",
    ask: () => "What is the topic, and what should the reader take away?",
  },
  length: {
    id: "length", label: "Length", priority: 1,
    detect: [/\b\d[\d,]*\s*(?:-\s*\d[\d,]*\s*)?(?:words?|pages?|minutes?|mins?|posts?|articles?|slides?)\b/i],
    vague: [{ re: /\b(?:short|long|brief|detailed|in[- ]depth|few|several|comprehensive|concise)\b/i, reason: "Length wording with no number." }],
    missing: "Length or quantity was not stated.",
    ask: (x) => x ? `How many words or pieces does ${q(x)} mean?` : "How long should each piece be, and how many do you need?",
  },
  audience: {
    id: "audience", label: "Audience and tone", priority: 2,
    detect: [/\b(?:for|aimed at|targeting)\s+(?:our\s+|my\s+|the\s+)?(?:customers|beginners|students|professionals|teenagers|parents|developers|founders|readers|audience|buyers)\b/i],
    vague: [{ re: /\b(?:engaging|catchy|professional|fun|compelling|punchy|viral|fresh|creative)\b/i, reason: "Tone wording with no example." }],
    missing: "Audience and tone were not stated.",
    ask: (x) => x ? `Who is this for, and what does ${q(x)} sound like to you? A sample would help.` : "Who is the audience, and is there a sample whose tone you like?",
  },
  sources: {
    id: "sources", label: "Source material", priority: 1,
    detect: [
      /\b(?:i|we)\s*(?:will|'ll)?\s*(?:provide|send|share)\b[^.\n]{0,40}\b(?:notes?|outline|brief|sources?|facts?|data|links?|interviews?|research|keywords?)\b/i,
      /\b(?:based on|using|from)\s+(?:the\s+|our\s+|my\s+)?(?:attached|notes|outline|brief|research|sources|document|report)\b/i,
    ],
    vague: [{ re: /\b(?:research|sources?|keywords?|seo)\b/i, reason: "Mentioned, but who provides it is not stated." }],
    missing: "Source facts and keywords were not stated.",
    ask: () => "Will you provide facts, notes or keywords, or should I research them?",
  },
  requirements: {
    id: "requirements", label: "Requirements", priority: 1,
    detect: [/\b(?:must|should|needs? to|has to|have to|required to)\s+[^.\n]{3,60}/i],
    vague: [{ re: /\b(?:simple|basic|small|big|large|full|complete|everything|etc\.?|and so on|something|stuff|things)\b/i, reason: "Scope wording with no detail." }],
    missing: "No specific requirements were stated.",
    ask: () => "What must it do? Please list the three most important requirements.",
  },
} satisfies Record<string, Spec>;

const SPECS: Record<ProjectType, Spec[]> = {
  website: [S.deliverable, S.pages, S.features, S.content, S.design, S.deadline, S.budget, S.techWeb, S.done],
  app: [S.deliverable, S.platform, S.features, S.content, S.design, S.deadline, S.budget, S.techApp, S.done],
  design: [S.deliverable, S.format, S.style, S.brandinfo, S.rounds, S.deadline, S.budget, S.done],
  content: [S.deliverable, S.content, S.topic, S.length, S.audience, S.sources, S.rounds, S.deadline, S.budget, S.done],
  general: [S.deliverable, S.requirements, S.content, S.deadline, S.budget, S.done],
};

const TYPE_RE: Record<Exclude<ProjectType, "general">, RegExp> = {
  website: /\b(?:web ?sites?|web ?pages?|landing pages?|online (?:store|shop)|web ?shop|e-?commerce (?:site|store)|portfolio site|blog site|homepage)\b/i,
  app: /\b(?:mobile apps?|android apps?|ios apps?|iphone apps?|web apps?|apps?|applications?|saas|software|dashboard|portal|platform)\b/i,
  design: /\b(?:logos?|branding|brand identity|posters?|flyers?|banners?|brochures?|packaging|illustrations?|mock-?ups?|business cards?|infographics?)\b/i,
  content: /\b(?:blog posts?|articles?|reports?|guides?|copywriting|newsletters?|captions?|e-?books?|scripts?|white ?papers?|case stud(?:y|ies)|product descriptions?|video)\b/i,
};

/* ---------- helpers ---------- */
function earliest<T extends { re: RegExp }>(list: T[], text: string) {
  let best: { quote: string; start: number; end: number; item: T } | null = null;
  for (const item of list) {
    const m = item.re.exec(text); // all patterns are non-global, so no lastIndex state
    if (m && m[0] && (!best || m.index < best.start))
      best = { quote: m[0], start: m.index, end: m.index + m[0].length, item };
  }
  return best;
}
const detectorsFor = (spec: Spec, type: ProjectType): RegExp[] =>
  spec.id === "deliverable" ? (type === "general" ? [] : [TYPE_RE[type]]) : spec.detect;
const hitFor = (spec: Spec, type: ProjectType, text: string) =>
  earliest(detectorsFor(spec, type).map((re) => ({ re })), text);

function detectType(text: string): ProjectType {
  const order = ["website", "app", "design", "content"] as const;
  let best: ProjectType = "general", top = 0;
  for (const t of order) {
    const n = (text.match(new RegExp(TYPE_RE[t].source, "gi")) ?? []).length;
    if (n > top) { top = n; best = t; }
  }
  return best;
}

/* ---------- main analysis ---------- */
export function analyse(raw: string): Analysis {
  const text = raw.replace(/\r\n/g, "\n").slice(0, MAX_CHARS);
  const letters = text.match(/\p{L}/gu) ?? [];
  const latin = text.match(/[A-Za-z]/g) ?? [];
  if (letters.length > 20 && latin.length / letters.length < 0.6) {
    return { text, type: "general", items: [], notice: "Version 1 supports English requests only. Please paste an English message." };
  }

  const type = detectType(text);
  const items: Item[] = SPECS[type].map((spec) => {
    const base = { id: spec.id, label: spec.label, priority: spec.priority, source: "request" as const };
    const hit = hitFor(spec, type, text);
    if (hit)
      return { ...base, status: "confirmed", quote: hit.quote, start: hit.start, end: hit.end, reason: "The request states this explicitly.", question: spec.ask() };
    const v = earliest(spec.vague, text);
    if (v)
      return { ...base, status: "unclear", quote: v.quote, start: v.start, end: v.end, reason: v.item.reason, question: spec.ask(v.quote) };
    return { ...base, status: "missing", quote: "", start: 0, end: 0, reason: spec.missing, question: spec.ask() };
  });
  return { text, type, items };
}

/** Improvement 3: the client's reply moves items to Confirmed, quoting the reply. */
export function applyReply(a: Analysis, reply: string): Item[] {
  if (!reply.trim()) return a.items;
  const r = reply.slice(0, MAX_CHARS);
  return a.items.map((it) => {
    if (it.status === "confirmed") return it;
    const spec = SPECS[a.type].find((s) => s.id === it.id);
    const hit = spec && hitFor(spec, a.type, r);
    return hit
      ? { ...it, status: "confirmed" as const, quote: hit.quote, start: hit.start, end: hit.end, reason: "Settled by the client's reply.", source: "reply" as const }
      : it;
  });
}

/** Used by tests: every Confirmed item must quote the exact pasted text. */
export function verifyQuotes(a: Analysis, reply = ""): boolean {
  return applyReply(a, reply).every((it) => {
    if (it.status !== "confirmed") return true;
    const src = it.source === "reply" ? reply : a.text;
    return it.quote !== "" && src.slice(it.start, it.end) === it.quote;
  });
}

/* ---------- questions and export ---------- */
export type Question = { id: string; priority: Priority; text: string };
export function buildQuestions(items: Item[]): Question[] {
  return items
    .map((it, i) => ({ it, i }))
    .filter(({ it }) => it.status !== "confirmed")
    .sort((a, b) => a.it.priority - b.it.priority || a.i - b.i)
    .map(({ it }) => ({ id: it.id, priority: it.priority, text: it.question }));
}

export type Doc = {
  type: ProjectType;
  fields: { label: string; value: string; source: string }[];
  checklist: { label: string; done: boolean; value: string }[];
  questions: string[];
};
export function buildDoc(type: ProjectType, items: Item[], edits: Record<string, string>, checked: Record<string, boolean>, questions: string[]): Doc {
  const fields = items.map((it) => {
    const value = (edits[it.id] ?? (it.status === "confirmed" ? it.quote : "")).trim();
    return {
      label: it.label,
      value: value || "To be confirmed",
      source: it.status === "confirmed" && it.quote ? `${it.source === "reply" ? "client reply" : "request"}: “${it.quote}”` : "",
    };
  });
  return {
    type, fields, questions,
    checklist: items.map((it, i) => ({ label: it.label, done: !!checked[it.id], value: fields[i].value })),
  };
}

export function renderMarkdown(d: Doc): string {
  return [
    "# Draft project brief", "",
    "_Draft for human review. Only details the client confirmed are filled in._", "",
    `**Project type:** ${TYPE_LABEL[d.type]}`, "", "## Brief",
    ...d.fields.map((f) => `- **${f.label}:** ${f.value}${f.source ? ` _(${f.source})_` : ""}`),
    "", "## Deliverables checklist",
    ...d.checklist.map((c) => `- [${c.done ? "x" : " "}] ${c.label}: ${c.value}`),
    "", "## Questions for the client",
    ...d.questions.map((t, i) => `${i + 1}. ${t}`), "",
  ].join("\n");
}
export function renderText(d: Doc): string {
  return [
    "DRAFT PROJECT BRIEF (for human review)", `Project type: ${TYPE_LABEL[d.type]}`, "",
    ...d.fields.map((f) => `${f.label}: ${f.value}${f.source ? `  [${f.source}]` : ""}`),
    "", "DELIVERABLES CHECKLIST",
    ...d.checklist.map((c) => `[${c.done ? "x" : " "}] ${c.label}: ${c.value}`),
    "", "QUESTIONS FOR THE CLIENT",
    ...d.questions.map((t, i) => `${i + 1}. ${t}`), "",
  ].join("\n");
}

export const EXAMPLES = [
  { label: "Vague website", text: "Build a modern website quickly." },
  { label: "Bakery site", text: "Hi! We run a small bakery in Pune and need a simple website with 4 pages: home, menu, about and contact. We'll send the photos and the logo. Budget is ₹40,000 and we'd like it live by 20 January." },
  { label: "Gym app", text: "Can you make an app for our gym? It should be user-friendly and ready ASAP." },
];
