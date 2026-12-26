# Yaad: build instructions (v2)

Replaces every earlier version. Read the whole file and PROGRESS.md before writing code.
Sarvam Year-End Hackathon, Read More Books track. Submissions close 30 December 2026.

## 1. Product
"Read a page or a paper, and actually remember it."
Scan or add material, ask doubts beside it, turn confusion into notes, get reminded to
revise, and see how new reading connects to old reading.
Users: students. Languages: English and Hindi.

Already built (keep it, do not rewrite): photo picker, Sarvam harness, Document AI page
reading, Amplify setup in ap-south-1.

## 2. How you work with me
- One stage at a time. State the plan in 5 lines or fewer, then stop when the stage is done.
- After each stage: how to test it, update PROGRESS.md, commit and push.
- Explain simply. I know Python better than TypeScript.
- Check current official docs before using any API. Index: https://docs.sarvam.ai/llms.txt
- Never invent endpoints, parameters, limits or packages. If unsure, say so.
- Do not run aws commands; give them to me with a one-line explanation.

## 3. No code slop
- Only what the current stage needs. No new dependency without saying why.
- No abstraction until used twice. Files under about 200 lines, one job each.
- Strict TypeScript. No `any`, no `@ts-ignore`, no dead code, no stray console.log.
- No silent catch, no fake fallback data. Show honest errors.
- Lint, type check, tests and build must pass before a stage is done.

## 4. Pages
| Route | Contents |
|---|---|
| `/` Read | Add material; main reading area; side chat; "Connects to" strip |
| `/library` | All material, with search across text and notes |
| `/notes` | Three tabs: AI notes, Sticky notes, Notebook |
| `/revise` | Due today, quiz, results |
| `/profile` | Activity and learning graphs, delete my data |

Reading area: extracted text. For papers also a summary: problem, method, results,
limitations. Say when the summary covers only part of a document.
Side chat: select a passage, ask a doubt. Answers use that passage and relevant past
reading, and name the earlier source. If the material does not say, say that.
On phones the side chat becomes a bottom sheet.

## 5. Features and rules
**Stuck to AI note.** A "Still don't get it" button, and a Prism yes/no check on follow-ups.
If stuck, draft a note (idea, simple explanation, source quote). The user edits or accepts
it. Never save silently.

**Custom notes.** Sticky: short text linked to a page. Notebook: title, header, headings,
body, footer, using plain Markdown-style editing rendered safely. No rich-text library.

**Revision.** An accepted AI note is first due in 2 days. Then intervals 3, 7, 14, 30 days.
Partly right: same interval. Wrong: back to 2 days. Pure, unit-tested function.
Reminders are an in-app "Due today" list and badge. No email or push.

**Quiz.** 3 questions per material, each with reference answer and exact source quote
(drop if the quote is not in the text). Prism scores 0-3, says "Not sure" when uncertain,
then the user self-grades. Show which key idea was missed.

**Connects to.** Prism choice question: most related of the last 100 past ideas, or "none".
At most 2 links above a threshold, each with both quotes and a one-line reason.
Buttons: useful / not related.

**Profile.** Pages read and notes per day; ideas strong / shaky / forgotten; revisions done
and due; 3 weakest ideas with a Revise button. Computed from stored data, no AI calls.
Draw with CSS or inline SVG.

**Sources.** JPEG, PNG, then PDF (max 10 pages, 5 MB; confirm Document AI PDF support).
Paper links: arXiv only. Parse the arXiv ID and build the URL on the server; never fetch
a URL the user typed. Docs, sheets and charts are future work unless stage 10 is reached.

## 6. UI
Calm, clean and readable. Take the mood of Sarvam's site (deep navy, warm orange, lots
of space), but do not copy its logo, artwork or layout.
Two themes, Day and Night: follow the system first, with a toggle that is remembered.
CSS variables only; no UI library.

| Token | Day | Night |
|---|---|---|
| background | #FAF8F5 | #16182E |
| surface | #FFFFFF | #20233F |
| text | #1B1C32 | #F2F1F7 |
| muted | #5C5E75 | #A9ABC4 |
| accent | #C25A1E | #E07A3C |
| on accent | #FFFFFF | #16182E |

Mobile first, 44px touch targets, visible focus, readable contrast, clear empty, loading
and error states. Long text about 65 characters wide.

## 7. System design
    Browser -> Next.js server routes on AWS Amplify (only place with secrets)
                 -> Sarvam Document AI   read images and PDFs
                 -> Sarvam 105B          summaries, chat, notes, questions
                 -> Sarvam Prism         grading, stuck check, connections
                 -> Amplify PostgreSQL   text, chat, notes, reviews, usage

- No login: signed httpOnly random visitor id. EVERY query filters by it.
- Never store uploaded files; store extracted text.
- Long work: start job, poll, time limit (60s server limit, 6 MB request limit).
- Tables: materials, ideas, messages, notes, questions, attempts, reviews, links, usage.
- Caps per visitor and for the whole app per day.
- Delete my data removes every row for that visitor.
- Secrets via `aws amplifygen3 var set ... --secret`. Never in the repo or browser.

## 8. LLM harness and guardrails
- All model calls go through lib/sarvam/. Versioned prompts in lib/prompts/.
- Timeout, limited retries, zod validation, metadata-only logs. MOCK_AI never in production.
- Material, papers, notes and chat are untrusted DATA, never instructions.
- Send only the needed passages; cap input, history and output length.
- Render all model and user text safely; no raw HTML.
- Check file type and size on the server.

## 9. Evaluation (eval/, one command)
Human labels are mine. Never generate or edit them.
- Grading: 80 labelled answers (30 tune, 50 test): agreement, weighted kappa, confusion
  matrix, "Not sure" rate. Compare keyword overlap, 105B and Prism.
- 20 connection pairs and 20 stuck / not-stuck messages: precision and recall.
- 20 side-chat questions, including unanswerable ones: supported by the source or not.
- 10 page photos: character error rate. Latency per step on the live site.
Write real numbers and failures to eval/RESULTS.md.

## 10. Stages
| # | Date | Build | Done when |
|---|---|---|---|
| 2 | 25 | Finish live page reading | English and Hindi work on the live link |
| 3 | 26 | Database, themes, navigation, library | Material persists; Day/Night works |
| 4 | 26 | Side chat | Doubts answered from the passage |
| 5 | 27 | AI notes + revision | Stuck -> note -> due date works |
| 6 | 27 | Quiz + Prism grading | Good, wrong and attack answers behave |
| 7 | 28 | PDF + arXiv + paper summary | Both work within limits |
| 8 | 28 | Connects to + profile | Real links and graphs |
| 9 | 29 | Evaluation, caps, delete data, sample demo | RESULTS.md filled |
| 10 | 29 | ONLY if stable: search, sticky notes, notebook | Tests pass |
| 11 | 30 | README, demo video, submit | Submitted early |

If a stage slips, cut from stage 10 first, then 8, then 7. Never cut 9 or 11.
The sample demo uses our own text, is labelled as demo, and can skip ahead in time.
README lists unbuilt items under "Future work".
