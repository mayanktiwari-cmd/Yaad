# Yaad

> **Read a page or a paper, and actually remember it.**  
> Built for the Sarvam Year-End Hackathon (Read More Books track) — English & Hindi.

## Problem

Students photograph book pages or open arXiv papers, understand half of it in the moment, and forget most of it within a week. Highlighting feels productive, yet passive rereading rarely sticks.

Yaad turns any scanned page, short PDF, or arXiv paper into an active study loop:
1. **Read** (`/`): Scan a JPEG/PNG page or PDF (up to 10 pages, 5 MB) or import an arXiv paper by ID.
2. **Ask Yaad** about the reading or a selected passage. Formatted replies can include related background, labelled when the model flags it as outside the reading. No web search is performed. Long readings use selected sections. Highlight text in the document or a reply to create a sticky note or notebook page with an editable headline.
3. **Turn confusion into AI notes**: Click **Still don't get it** (or let Sarvam Prism detect follow-up confusion), review/edit the drafted note + source quote, and accept it into your revision queue.
4. **Revise on schedule** (`/revise`): Accepted AI notes start due in **2 days**, then step through **3, 7, 14, and 30 days** (`partly` repeats the interval, `wrong` resets to 2 days). Quiz answers are graded 0–3 by Sarvam Prism with a **"Not sure"** self-grade fallback.
5. **Connect ideas** (**Connects to**): Sarvam Prism compares each new idea against your last 100 past ideas (plus `"none"`) and surfaces up to 2 related past quotes with a one-line explanation and `useful` / `not related` feedback.
6. **Track & manage data** (`/library`, `/notes`, `/profile`): Search across saved text and notes, manage AI notes / sticky notes / Markdown-style notebook, inspect CSS/SVG activity & idea-health graphs, or wipe everything with **Delete my data**.

## Live Link & Demo Video

- **Live link:** [Yaad preview](https://preview-4vg2--yaad.amplify.app) (deployed separately from Git)
- **Demo video:** _To be added before final Dec 30 submission_

## Architecture

```text
Phone / Desktop Browser (Next.js 16 + React 19, Day/Night CSS variables)
  -> Next.js Server Routes on AWS Amplify Gen 3 (ap-south-1, only place with secrets)
       -> Sarvam Document AI   (POST /doc-ai/v1/job/parse)       read JPEG, PNG, PDF
       -> Sarvam 105B          (POST /v2/chat/completions)        reading chat, notes, quiz, summaries, link reasons
       -> Sarvam Prism         (POST /v2/systemone)               0-3 grading, stuck noul check, idea choice links
       -> Amplify PostgreSQL   (PostgREST Data API + SigV4)       materials, ideas, messages, notes, reviews,
                                                                  questions, attempts, links, usage
```

### Security & Guardrails
- **No login required:** A signed, `httpOnly`, `SameSite=Lax` random `yaad_vid` cookie identifies each visitor (`HMAC-SHA256` with `VISITOR_SECRET`). Every database query filters by `visitor_id`.
- **Private files.** Yaad validates file signatures and size. With S3 connected, the server stores the original PDF or image under a visitor-specific key and checks ownership on every read. Photos over 5 MB use a reduced JPEG. Delete my data also removes stored files. Without S3 the last upload has a temporary in-tab preview and only its text persists. Previous text-only readings and arXiv imports have no original file.
- **Untrusted data separation:** Book text, papers, notes, and student answers are passed as delimited `DATA` blocks, never instructions.
- **Quote verification:** Generated quiz questions include a verbatim `source_quote` verified in code against normalized material text; ungrounded questions are dropped.
- **Safe rendering:** Model and user text (including Notebook Markdown blocks) is parsed into plain React text nodes—no raw HTML injection.
- **Usage caps:** Per-visitor and app-wide daily caps protect API credits.
- **Secrets management:** `SARVAM_API_KEY` and `VISITOR_SECRET` live only in `.env.local`/`.env` locally and AWS Amplify secrets (`aws amplifygen3 var set ... --secret`) in the cloud. `MOCK_AI=true` is blocked when `NODE_ENV === "production"`.

## Sarvam Products Used

| Product | Model / Endpoint | Role in Yaad |
|---|---|---|
| **Sarvam Document AI** | `sarvam-vision-v1` (`/doc-ai/v1/job/parse`) | Async OCR & layout parsing for English (`en-IN`) and Hindi (`hi-IN`) book pages and PDFs |
| **Bulbul** | `bulbul:v4-flash` (`/text-to-speech`) | Read extracted text, selections, answers, notes and quiz prompts |
| **Saaras** | `saaras:v4` (`/speech-to-text`) | Editable spoken chat questions and quiz answers |
| **Sarvam 105B** | `sarvam-105b` (`/v2/chat/completions`) | Document-first chat, AI note drafting, 3-question quiz generation, paper summaries, one-line link reasons |
| **Sarvam Prism** | `sarvam-prism` (`/v2/systemone`) | `score` (0–3 quiz grading + "Not sure" uncertainty), `noul` (stuck check), `choice` (last 100 ideas + `"none"`) |

## Routes

| Route | Purpose |
|---|---|
| `/` | Read: photo/PDF/arXiv/sample-demo input, original or extracted text, paper summary, Connects to strip, full-width chat beneath the reader, inline quiz |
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
   This applies four SQL files in order. The third installs the server-only function for atomic note saves. The fourth adds the optional file type for saved originals. For a disposable test database, run `psql -X -v ON_ERROR_STOP=1 -f tests/sql/notes.sql` with the test database selected. The SQL test rolls back its fixtures.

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

## Preview storage and deployment

Use a dedicated private S3 bucket in the same account, with Block Public Access enabled and versioning off so deletion removes the object. Keep the bucket separate for each environment. Follow the [Amplify S3 integration guide](https://docs.aws.amazon.com/amplify/latest/userguide/integrations-amazon-s3.html). The integration provides server credentials, `BUCKET_NAME` and `BUCKET_REGION`. Do not configure public file URLs.

Connect the existing bucket once, replacing `YOUR_BUCKET` with its name.

```sh
aws amplifygen3 integration connect s3 --name yaad-originals --id YOUR_BUCKET --env preview --region ap-south-1
```

Confirm both application secrets are configured in preview. Deploy from the project root to apply the fourth migration and publish the reader.

```sh
aws amplifygen3 deploy --env preview --region ap-south-1
```

Upload a two-page PDF. Switch pages, zoom, toggle Text, select a passage, save it to Notebook, then reload the reading and confirm the original opens. Ask for a simple explanation and a related example. Select text from an answer and save a sticky note. Edit both titles and bodies in Notes and reload. Use a separate test visitor to verify file access is isolated. Test deletion only with disposable data.

## Listening and speaking

Tap **Listen to reading** to hear the extracted text. On scanned pages choose **Text** to highlight a shorter passage. Pause, resume, adjust speed or stop in the playback bar. Long texts play in sections of up to 800 characters. Each section and each transcription counts against the daily usage cap.

On HTTPS or localhost, choose **Speak** and allow microphone access. Stop within 27 seconds or let recording end automatically. The browser sends the recording to Yaad for Sarvam transcription. Edit the draft before sending or grading. Cancel discards the current recording. Yaad stores no audio. Sending a question saves the edited text in chat history.

## Adding to an existing notebook

In the reader, highlight a passage or part of an answer. Choose a notebook in **Save to**, adjust the headline if needed and select **Add to notebook**. The same destination picker is in the Sticky notes and Notebook forms. Choosing an existing destination adds a titled section to that notebook. It keeps the notebook’s current title, header, footer and original source link.

To copy a saved note, select **Add to notebook**, choose the destination and select **Add copy**. The source note remains available. If the notebook changed in another tab, review it before refreshing the list and selecting it again. Each notebook page holds up to 20,000 characters including headings.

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

- **Teach it back** with per-idea feedback and a spoken follow-up.
- **Docs, spreadsheets, and chart extraction:** Beyond JPEG/PNG/PDF/arXiv.
- **Push/email reminders:** Currently reminders are in-app only (`Due today` list and badge).
