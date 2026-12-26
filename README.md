# Yaad

> **Read a page or a paper, and actually remember it.**  
> Built for the Sarvam Year-End Hackathon (Read More Books track) — English & Hindi.

## Problem

Students photograph book pages or open arXiv papers, understand half of it in the moment, and forget most of it within a week. Highlighting feels productive, yet passive rereading rarely sticks.

Yaad turns any scanned page, short PDF, or arXiv paper into an active study loop:
1. **Read** (`/`): Scan a JPEG/PNG page or PDF (up to 10 pages, 5 MB) or import an arXiv paper by ID.
2. **Ask doubts beside it**: Select a passage and ask in English or Hindi. Answers stay grounded in the passage and cite relevant past reading—or honestly say when the material does not say.
3. **Turn confusion into AI notes**: Click **Still don't get it** (or let Sarvam Prism detect follow-up confusion), review/edit the drafted note + source quote, and accept it into your revision queue.
4. **Revise on schedule** (`/revise`): Accepted AI notes start due in **2 days**, then step through **3, 7, 14, and 30 days** (`partly` repeats the interval, `wrong` resets to 2 days). Quiz answers are graded 0–3 by Sarvam Prism with a **"Not sure"** self-grade fallback.
5. **Connect ideas** (**Connects to**): Sarvam Prism compares each new idea against your last 100 past ideas (plus `"none"`) and surfaces up to 2 related past quotes with a one-line explanation and `useful` / `not related` feedback.
6. **Track & manage data** (`/library`, `/notes`, `/profile`): Search across saved text and notes, manage AI notes / sticky notes / Markdown-style notebook, inspect CSS/SVG activity & idea-health graphs, or wipe everything with **Delete my data**.

## Live Link & Demo Video

- **Live link:** _Deploy latest `main` via `aws amplifygen3 deploy` (`ap-south-1`) and paste URL here_
- **Demo video:** _To be added before final Dec 30 submission_

## Architecture

```text
Phone / Desktop Browser (Next.js 16 + React 19, Day/Night CSS variables)
  -> Next.js Server Routes on AWS Amplify Gen 3 (ap-south-1, only place with secrets)
       -> Sarvam Document AI   (POST /doc-ai/v1/job/parse)       read JPEG, PNG, PDF
       -> Sarvam 105B          (POST /v2/chat/completions)        side chat, notes, quiz, summaries, link reasons
       -> Sarvam Prism         (POST /v2/systemone)               0-3 grading, stuck noul check, idea choice links
       -> Amplify PostgreSQL   (PostgREST Data API + SigV4)       materials, ideas, messages, notes, reviews,
                                                                  questions, attempts, links, usage
```

### Security & Guardrails
- **No login required:** A signed, `httpOnly`, `SameSite=Lax` random `yaad_vid` cookie identifies each visitor (`HMAC-SHA256` with `VISITOR_SECRET`). Every database query filters by `visitor_id`.
- **No uploaded files stored:** Images and PDFs are checked for real magic bytes and size on the server, sent to Sarvam Document AI, and discarded. Only extracted text is persisted.
- **Untrusted data separation:** Book text, papers, notes, and student answers are passed as delimited `DATA` blocks, never instructions.
- **Quote verification:** Generated quiz questions include a verbatim `source_quote` verified in code against normalized material text; ungrounded questions are dropped.
- **Safe rendering:** Model and user text (including Notebook Markdown blocks) is parsed into plain React text nodes—no raw HTML injection.
- **Usage caps:** Per-visitor and app-wide daily caps protect API credits.
- **Secrets management:** `SARVAM_API_KEY` and `VISITOR_SECRET` live only in `.env.local`/`.env` locally and AWS Amplify secrets (`aws amplifygen3 var set ... --secret`) in the cloud. `MOCK_AI=true` is blocked when `NODE_ENV === "production"`.

## Sarvam Products Used

| Product | Model / Endpoint | Role in Yaad |
|---|---|---|
| **Sarvam Document AI** | `sarvam-vision-v1` (`/doc-ai/v1/job/parse`) | Async OCR & layout parsing for English (`en-IN`) and Hindi (`hi-IN`) book pages and PDFs |
| **Sarvam 105B** | `sarvam-105b` (`/v2/chat/completions`) | Grounded side chat, AI note drafting, 3-question quiz generation, paper summaries, one-line link reasons |
| **Sarvam Prism** | `sarvam-prism` (`/v2/systemone`) | `score` (0–3 quiz grading + "Not sure" uncertainty), `noul` (stuck check), `choice` (last 100 ideas + `"none"`) |

## Routes

| Route | Purpose |
|---|---|
| `/` | Read: photo/PDF/arXiv/sample-demo input, extracted text, paper summary, Connects to strip, side chat (bottom sheet on phones), inline quiz |
| `/library` | Saved materials with search across extracted text and notes |
| `/notes` | Three tabs: AI notes, Sticky notes, Notebook (plain Markdown-style editor) |
| `/revise` | Due today list + nav badge, recall quiz, grading results, clearly labelled demo skip-ahead button |
| `/profile` | Activity & idea-health SVG/CSS graphs (no AI calls), 3 weakest ideas, Delete my data |

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:** Copy `.env.example` to `.env.local` (or `.env`) and fill in:
   ```bash
   SARVAM_API_KEY=your_sarvam_key
   VISITOR_SECRET=a_random_string_at_least_16_chars
   AMPLIFY_BACKEND_URL=http://localhost:54321
   # Optional for offline development only (never set in production):
   # MOCK_AI=true
   ```
3. **Run local PostgreSQL (AWS Amplify Gen 3 + Docker):**
   ```bash
   aws amplifygen3 local init --type fullstack
   aws amplifygen3 local run
   ```
4. **Apply the database migrations** in a second terminal while the local backend is running.
   ```bash
   aws amplifygen3 local migration apply
   ```
   This applies all three SQL files in order. The third installs the server-only function for atomic note saves. For a disposable test database, run `psql -X -v ON_ERROR_STOP=1 -f tests/sql/notes.sql` with the test database selected. The SQL test rolls back its fixtures.

5. **Start the dev server** if Amplify has not already started it. Use the backend URL provided by the running local stack.
   ```bash
   npm run dev
   ```
6. **Run checks:**
   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```

## Verifying Notes

Save a sticky note and a notebook page, then reload each tab. Open a saved passage in Read, choose **Still don't get it**, check the draft against the source, and accept it. Reload Notes and confirm the new AI note and one review due in two days. Open a separate private session and confirm the first session’s notes stay private.

Notes load 20 at a time per tab. If a save times out, retry from the same editor without changing the text. The submission ID stays in memory until the save succeeds. If you reload or edit the text, check for a previous save before submitting again.

## Evaluation

Evaluation scripts live in `eval/` and report metrics to `eval/RESULTS.md` using human-labelled datasets supplied by the author (never auto-generated):
- **Grading (80 human-scored 0–3 answers; 30 tune / 50 test):** exact & within-1 agreement, quadratic weighted kappa, confusion matrix, "Not sure" rate, probability-band accuracy; compares keyword overlap, Sarvam 105B, and Sarvam Prism.
- **Connections (20 idea pairs) & Stuck detection (20 messages):** precision and recall.
- **Side chat (20 questions incl. unanswerable):** source-support accuracy.
- **Page reading (10 English/Hindi photos):** character error rate (CER) + live latency.

## Future Work

- **Saaras voice answers:** Spoken recall answers on mobile via Sarvam Saaras (`/speech-to-text`).
- **Docs, spreadsheets, and chart extraction:** Beyond JPEG/PNG/PDF/arXiv.
- **Push/email reminders:** Currently reminders are in-app only (`Due today` list and badge).
