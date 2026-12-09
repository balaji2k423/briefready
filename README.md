# BriefReady

**Clear briefs from vague requests.**

BriefReady is a web tool for freelancers and small teams. Paste a client message and it shows what the request confirms, what is unclear and what is missing. It then builds an editable brief, a deliverables checklist and a prioritised list of questions to send back to the client.

> **The rule: No quote. No claim.**
> A point is only marked *Confirmed* if the client's own words support it. Everything else reads "To be confirmed".

Built for the **Project Brief Review** hackathon (Round 2: The Build) by Balaji P.

- **Live demo:** TODO add link
- **Repository:** TODO add link

---

## The problem

Clients often send short requests like *"Build a modern website quickly."* They leave out the pages, features, content, deadline and definition of done. The builder then has to ask questions or guess, and guessing leads to rework, scope disputes and missed deadlines. BriefReady makes the gaps visible before a quote is given.

## How it works

1. **Paste** a client request (up to 10,000 characters).
2. **Analyse** to classify each point as Confirmed, Unclear or Missing.
3. **Review** the original text with highlighted phrases next to the classified points.
4. **Edit** the brief, checklist and questions. You can change any label.
5. **Send** the questions by copy, email or WhatsApp.
6. **Update** from the client's reply. Points it settles move to Confirmed.

| Status | Meaning | Evidence shown |
|---|---|---|
| Confirmed | The request states it explicitly | The quoted phrase |
| Unclear | Mentioned in vague wording (for example "modern", "ASAP") | The quoted phrase and the reason |
| Missing | An important decision the request does not address | No quote, because nothing was said |

## Features

- Single paste input, with the original wording shown beside the review
- Rule-based extraction of deliverables, features, constraints, dates, budget and responsibilities
- Vague-term flagging with a reason for each flag
- Gap detection against a checklist of decisions the project type usually needs
- Editable brief and deliverables checklist, built only from confirmed details
- Prioritised client questions: *Blocks the work*, *Affects price or schedule*, *Nice to settle*
- Copy to clipboard, download as `.md` or `.txt`, open in email or WhatsApp
- Manual label override (a point cannot be set to Confirmed without a supporting quote)
- English-only notice if other text is pasted

### The three named improvements

1. **Source highlighting.** Clicking a phrase in the original text selects its point, and clicking a point shows its phrase.
2. **Project-type checklists.** The gap check adapts to the detected type: website, app, design work, written content or general.
3. **Client reply update.** Paste the client's answer and the points it settles move to Confirmed, with the reply as the quoted source.

## Why rules instead of a generative model

A generative model can write wording the request never contained, which is the problem this product is meant to prevent. BriefReady uses sentence-level regular expressions and phrase lists. This keeps results repeatable (the same input always gives the same output), easy to test and easy to explain. A test checks that every displayed quote is an exact slice of the pasted text.

## Tech stack

| Layer | Choice |
|---|---|
| Front end | React + TypeScript, built with Vite |
| Analysis engine | Pure TypeScript functions (`src/engine/analyse.ts`) |
| Styling | Plain CSS (`hero.css`, `tool.css`) |
| Export | Browser Clipboard API, Blob download, `mailto:` and WhatsApp links |
| Storage | Browser `localStorage` for the current draft only |
| Testing | Vitest |
| Fonts | Inter, Playfair Display, Instrument Serif, IBM Plex Mono (Google Fonts) |

There is no server, database, API or account system.

## Project structure

```text
.
├── public/
│   └── hero.jpg              # hero background picture
├── src/
│   ├── App.tsx
│   ├── index.css             # fonts and base styles
│   ├── hero.css              # landing section styles
│   ├── tool.css              # workspace styles
│   ├── components/
│   │   ├── Hero.tsx          # landing section
│   │   └── BriefTool.tsx     # the workspace (paste, review, brief, questions)
│   └── engine/
│       ├── analyse.ts        # rule-based analysis engine
│       └── analyse.test.ts   # Vitest checks
└── README.md
```

## Getting started

Requires Node.js 18 or newer.

```bash
npm install
npm run dev
```

Open the local address shown in the terminal (usually `http://localhost:5173`).

Other commands:

```bash
npm run build      # production build into dist/
npm run preview    # preview the production build
npx vitest run     # run the engine tests
```

If Vitest is not installed yet: `npm install -D vitest`.

### Hero image

Put your background picture at `public/hero.jpg`. If you use another name or format (for example `.webp`), update `HERO_IMAGE` in `src/components/Hero.tsx`. If the file is missing, the hero falls back to a plain emerald gradient.

## Try it

Use the example chips under the text box:

- **Vague website:** `Build a modern website quickly.` shows two Unclear points and several Missing ones.
- **Bakery site:** a detailed request where pages, content, budget and deadline are Confirmed.
- **Gym app:** shows the app checklist and the vague words "user-friendly" and "ASAP".

Then open the **Client questions** tab, paste a reply such as `5 pages, we'll send the logo, live by 15 March.` and press *Update from reply*.

## Testing

`src/engine/analyse.test.ts` checks that:

- every Confirmed point is an exact slice of the pasted text, with a non-empty quote
- the same input always produces the same output
- vague words such as "modern" and "quickly" are flagged as Unclear

## Responsible design

| Area | Approach |
|---|---|
| Privacy | Pasted text is analysed in the browser and is never sent to a server. No accounts and no analytics. The current draft is kept in `localStorage`, and a **Clear all data** button removes it. |
| Security | Pasted text is always rendered as plain text, never as HTML. Input length is capped at 10,000 characters. |
| Human oversight | Output is labelled as a draft. Every field, label and question can be edited. Nothing is sent automatically. Email and WhatsApp open only when you click them. |
| Avoiding false certainty | Unresolved points read "To be confirmed". Uncertain matches are shown as Unclear, never Confirmed. |
| Accessibility | Status is shown by text and icon, not colour alone. Keyboard operable, labelled form fields, usable at phone widths, motion reduced for users who ask for it. |

Note: the page loads fonts from Google Fonts. This request does not include any pasted text.

## Known limitations

- English requests only.
- Rule-based extraction can miss unusual wording. Uncertain matches are shown as Unclear so the user can review them.
- Project type is detected from keywords, so a mixed request may be classified as the type with the most matches.
- Dates and amounts are recognised by pattern, not understood. "Next Friday" is flagged as relative timing.
- Drafts are stored per browser, not synced across devices.

## Roadmap

- More project types and larger word lists, extended from real sample requests
- Contradiction detection (for example "cheap" together with "premium")
- A clarity score and a printable one-page scope sheet
- More languages

## Disclosures

Required by the hackathon rules.

- **AI assistance:** TODO describe which parts were built with AI assistance (Claude was used for the analysis engine, interface code and styling).
- **Libraries:** React, Vite, TypeScript, Vitest, used under their open-source licences.
- **Fonts:** Inter, Playfair Display, Instrument Serif and IBM Plex Mono via Google Fonts (open licences).
- **Hero image:** TODO photographer name, source site and licence.
- **Research data:** sample requests and survey results referenced in the Round 1 plan are TODO describe, and anonymised.

## Author

**Balaji P**: team leader and sole member. Planning, research, analysis engine, interface, testing and documentation.

## Licence

TODO choose a licence (for example MIT) and add a `LICENSE` file.
