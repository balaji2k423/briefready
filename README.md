# BriefReady

BriefReady turns an English-language project request into a traceable draft brief, a verification checklist, and prioritised client questions. Confirmed details require an exact quote from the request or a reply. The result is a draft for human review.

**Live product:** https://briefready-zoi3.vercel.app/
**Public source:** https://github.com/balaji2k423/briefready

## Run locally

Requirements: Node.js 20.19+ or 22.12+ and npm.

```sh
npm install
npm run dev
```

Open the address Vite prints. Build and run the checks with:

```sh
npm run build
npm test
npm run eval
```

The rule-based workflow works without service credentials. Optional AI helpers prefer Groq's `openai/gpt-oss-20b` when `GROQ_API_KEY` is set in Vercel. `GROQ_MODEL` can optionally select another Groq model. Gemini remains a fallback when no Groq key is configured; set `GEMINI_API_KEY` and optionally `GEMINI_MODEL`. Keep all keys server-side and never commit them. AI requests time out after 7.5 seconds.

Gmail sending uses Nodemailer over TLS on `smtp.gmail.com:465`. Google requires 2-Step Verification to create an app password. Create one at [Google Account App Passwords](https://myaccount.google.com/apppasswords), then add `GMAIL_USER` and `GMAIL_APP_PASSWORD` to Vercel and redeploy. Keep the app password server-side; never place it in browser code or Git. An SMTP authentication error is returned without exposing the password.

### Enable accounts and cloud projects

The main workspace uses Supabase email/password authentication. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the Vercel project environment; these are used by the browser client. Apply [`supabase/migrations/20261214010000_brief_projects.sql`](supabase/migrations/20261214010000_brief_projects.sql) to the same Supabase project. Named project payloads are stored in `public.brief_projects` and protected by row-level policies matching each row's `user_id` to the signed-in user. Drafts and share-link owner tokens remain browser-local and are keyed per account. A shared judge demo login is displayed on the sign-in page; data saved in that account is visible to anyone using the demo credentials.

### Enable cloud share links

Cloud sharing requires the existing Supabase project and two **server-side** Vercel environment variables. It remains unavailable until the database migration and variables are configured; project accounts and JSON export work separately.

1. Create a Supabase project and apply [`supabase/migrations/20261214000000_brief_shares.sql`](supabase/migrations/20261214000000_brief_shares.sql) in its SQL editor.
2. In Vercel, add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the project environment. Mark the service-role key as sensitive. Never put it in browser code, `.env.example`, or Git.
3. Redeploy. The app checks the database before enabling sharing. Confirm `GET /api/project-share?health=1` returns `{"configured":true}`.

Creating a share link uploads the current request, brief edits, checklist state, questions, and reply history after the owner explicitly confirms. Anyone with the link can read that copy and send a reply for seven days. Replies appear in the owner's inbox and must be reviewed and loaded into the correct project before they change the brief. The random view token is kept in the URL fragment, so it is not sent in the initial page request. The creator's browser stores a separate owner token to check replies and revoke the link. Revocation is immediate on the next API request. The server stores only SHA-256 hashes of both access tokens. Expired and revoked records are inaccessible; operators should periodically purge old rows from `public.brief_shares` and `public.brief_share_replies`.

The Supabase service-role key bypasses row-level security and must stay only in Vercel server environment settings. This share system is link-based access, not user accounts, per-person permissions, encryption at rest managed by this app, or a substitute for consent to share sensitive client data.

## Main journey

1. Create an account or sign in, then paste a client message or choose an example; analyse and inspect each source-backed result.
2. Adjust the project type when needed, then edit the brief, checklist, and client questions.
3. Save named projects to your private account, or export a portable project JSON file to transfer it to another device.
4. Add replies one at a time. Earlier replies and exact quotes remain in the history; for changed values, choose whether to use the newer answer or keep the earlier one.
5. Copy or download the brief, or choose an optional AI/email action after reviewing the content.

## Round 3 improvements

The three Round 2 commitments are addressed in the build:

1. **Saved, shareable briefs:** named projects sync to the signed-in user's private Supabase account. Export/import moves the full draft and history between devices. The file is readable JSON and can be shared with selected recipients.
2. **Multi-reply history:** each reply is retained with its source evidence and timestamp. A later answer that changes a value is flagged, and the user can explicitly accept it or keep the earlier value. The selected value is reflected in the draft and saved with the project.
3. **Stronger extraction and measurable checks:** the rules now capture negative feature requirements as written, full acceptance conditions, report deliverables, writing asset ownership, and combined Android/iOS wording. Two labelled regression sets report precision and recall below.

## Evaluation

`npm run eval` runs both authored sets and prints the details:

- **Vague-term set:** 20 requests, 45 expected vague phrases. 45 true positives, 1 false positive, 0 false negatives: **97.8% precision, 100% recall**.
- **Varied extraction set:** 10 requests, 33 expected category/quote pairs. 33 true positives, 0 false positives, 0 false negatives: **100% precision, 100% recall**.

These small, hand-written development examples are not an independent test set and do not establish broad real-world accuracy. No participant research or usability sessions are claimed. The tests also verify exact source spans, repeatability, reply settlement, and contradiction flags.

## Technical design

- **Frontend:** React 19, TypeScript, Vite 8, and CSS.
- **Rule engine:** deterministic TypeScript patterns in `src/engine/analyse.ts`; no AI model is used for the main analysis.
- **Evidence:** each extraction includes its source, exact text, and character offsets. Missing points have no invented quote.
- **Reply history:** `src/engine/reply-history.ts` applies replies in order and flags changes without silently replacing earlier decisions.
- **Optional AI:** Vercel serverless functions call Groq's GPT-OSS 20B for additional gap suggestions, email drafting, and translation when `GROQ_API_KEY` is configured. Gemini is the fallback when no Groq key is present. Findings are checked against source text before display, and requests have a bounded timeout.
- **Optional email:** the Vercel serverless function uses Nodemailer and Gmail SMTP. It sends only after the user presses Send and confirms the recipient; Gmail credentials stay server-side.
- **Storage and accounts:** Supabase Auth manages email/password accounts; named projects live in Postgres with row-level security scoped by user ID. Per-account browser storage holds the working draft and share-link owner tokens. Optional cloud shares and the client reply inbox use a Vercel serverless API and separate Supabase tables.
- **Portable sharing:** exported project JSON includes client text, edits, checklists, questions, and replies. It is not encrypted, password-protected, or revocable. Optional cloud links are revocable and expire after seven days. Anyone holding the link can view the shared copy and submit a reply, but cannot edit the brief. Cloud links require the operator's Supabase and Vercel setup above.
- **Limits:** English-focused rules can miss unusual wording, one result per category may not capture every repeated feature, and a contradiction needs human judgement. Each request and reply is capped at 10,000 characters.

## Improvements since Round 2

The original source highlighting, project-specific checklists, and client reply update remain. Round 3 adds named cloud saves with private accounts, automatic analysis-result scrolling, improved AI gap suggestions, email draft cleanup after send, ordered reply evidence with conflict flags and a human decision for changed values, broader pattern coverage, measurable evaluation output, and optional revocable seven-day cloud share links with an owner-only reply inbox.

## Roadmap

1. Expand the labelled set with independently reviewed requests and report results by project type and category.
2. Add team workspaces with role-based access and a managed retention policy.
3. Add client approvals with a review portal, approval checkpoints and an auditable record of agreed scope.

## Contribution

OpenAI Codex was used as a development and documentation assistant. Team members should review the source history and describe their own contributions accurately. Do not claim participant feedback that was not collected.


