# Yaad Progress (v2 plan)

## Done
- **Stage 0–2 (2026-12-25):** Verified Sarvam & Amplify Gen 3 docs, deployed Stage 1 in `ap-south-1`, built Sarvam harness (`lib/sarvam/client.ts`) and async Document AI page reading (`lib/sarvam/doc-ai.ts`). User added `SARVAM_API_KEY`.
- **Stage 3 (2026-12-25):** Added `public.materials` SQL migration, signed `httpOnly` `yaad_vid` cookie, Day/Night CSS tokens + remembered toggle, responsive nav shell (`/`, `/library`, `/notes`, `/revise`, `/profile`), and Save to library flow.
- **Stage 4 — Side chat (2026-12-26):**
  - Built Sarvam 105B client (`lib/sarvam/chat.ts`) + versioned prompts (`lib/prompts/versions.ts`) + chat DB (`lib/chat-db.ts`).
  - Added `GET/POST /api/materials/[id]/chat` using selected passage, current excerpt, and relevant past reading snippets (naming `citedSource`), with mobile bottom sheet UI (`components/SideChat.tsx`).
- **Stage 5 — AI notes + revision (2026-12-26):**
  - Added Prism `noul` stuck detection (`checkIfUserIsStuck`) + "Still don't get it" button + `POST /api/materials/[id]/note-draft` (user edits & accepts before saving; never saved silently).
  - Implemented pure revision scheduler (`lib/revision.ts`: 2, 3, 7, 14, 30 days; `partly` repeats; `wrong` resets to 2 days), `GET /api/revise` + `POST /api/revise/[id]`, **Due today** nav badge (`components/AppShell.tsx`), and `/revise` board (`components/ReviseBoard.tsx`).
- **Stage 6 — Quiz + Prism grading (2026-12-26):**
  - Added grounded 3-question generator (`POST /api/materials/[id]/quiz`) with code-side exact-quote normalization check (`lib/quote-check.ts`) and refusal handling for unsafe/non-study text.
  - Added Prism `score` (0–3) grading (`POST /api/materials/[id]/grade`), empty-answer = 0 shortcut without model call, "Not sure" self-grade (`PATCH /api/attempts/[id]`), and missed-idea display (`components/QuizPanel.tsx`).
- **Stage 7 — PDF + arXiv + paper summary (2026-12-26):**
  - Extended upload magic-byte validation (`lib/image-server.ts`) and Document AI (`lib/sarvam/doc-ai.ts`) to support PDFs (max 5 MB, max 10 pages).
  - Added safe arXiv ID-only importer (`lib/arxiv.ts`, `POST /api/arxiv`) and Sarvam 105B paper summary (`POST /api/materials/[id]/summary`, `components/PaperSummaryCard.tsx`) showing problem, method, results, limitations, and partial-document notice.
- **Stage 8 — Connects to + profile (2026-12-26):**
  - Added Prism `choice` idea matching over up to 100 past ideas + `"none"` + 105B one-line reason (`lib/links-db.ts`, `GET/POST /api/materials/[id]/links`, `PATCH /api/links/[id]`, `components/ConnectsStrip.tsx`) with `useful` / `not related` feedback.
  - Added computed-only Profile stats & inline SVG/CSS charts (`lib/profile-stats.ts`, `lib/profile-db.ts`, `GET /api/profile`, `components/ProfileView.tsx`): 7-day pages & notes bars, strong/shaky/forgotten counts, revisions done/due, 3 weakest ideas with Revise link.
- **Stage 9 — Caps, delete data, sample demo, eval (2026-12-26):**
  - Added per-visitor (60/day) and app-wide (600/day) daily usage caps (`lib/usage-db.ts`) and full **Delete my data** (`DELETE /api/profile`).
  - Added clearly labelled `[Demo]` sample data + `POST /api/demo` and `POST /api/demo/skip` ("Skip ahead 3 days (Demo)").
  - Built one-command evaluation runner (`npm run eval` -> `eval/run.ts`, `eval/metrics.ts`, `eval/data/README.md`, `eval/RESULTS.md`) without generating fake human labels.
- **Stage 10 — Search, sticky notes, Markdown notebook (2026-12-26):**
  - Added `/library` search across material text and notes (`GET /api/materials?q=...`), sticky notes linked to pages, and safe Markdown-style Notebook (`lib/markdown-safe.ts`, `components/NotesManager.tsx`).
- **Verification (2026-12-26):** `npm run lint`, `npm run typecheck`, `npm test` (`31/31`), `npm run eval`, and `npm run build` all pass.

## Pending
- Deploy v2 to AWS Amplify (`ap-south-1`), set `VISITOR_SECRET` + `SARVAM_API_KEY` (if not set on both `preview` and `production`), and verify live on phone (English & Hindi photos, PDF, arXiv, DB persistence).
- Fill in human-labelled datasets in `eval/data/*.jsonl` and run `npm run eval` to populate `eval/RESULTS.md`.
- Record demo video and update live link + video link in `README.md` before final Dec 30 submission (Stage 11).

## Known Bugs / Open Questions
- **Live DB migration & live Sarvam API calls** need end-to-end testing on the deployed Amplify URL (agent sandbox blocks Docker/AWS CLI).
- **Human evaluation labels** are not yet present in `eval/data/`; `eval/RESULTS.md` honestly reports awaiting human labels.
- **Saaras voice answers** remain under Future work in `README.md`.
- **Transitive `npm audit` warning:** 3 high-severity findings from Amplify/AWS SDK dependencies.

## v3 Stage A — local fix, preview verification pending (26 Dec)
- Reproduced the screenshot on the existing local Next server. GET /api/notes returned an HTML 404. GET /api/materials and /api/revise returned JSON 500 errors for a missing or too-short VISITOR_SECRET. A clean build includes /api/notes.
- Declared the Amplify backend in amplify.jsonc. Notes load independently of optional library links. Added Go to Read, retry, separate manual drafts, safe response handling, visitor checks for linked pages and quote checks for AI notes. Server diagnostics use operation names and error codes without row data.
- Local checks passed in a clean source copy without .env. All 35 tests, lint, typecheck and production build passed. Both SQL migrations applied to disposable PostgreSQL 15 and all three note kinds persisted. A separate route smoke test used simulated Sarvam and database responses to check drafting, saving, reloading, scheduling and visitor isolation.
- Preview URL supplied by the owner timed out during verification. Check the two secret names and applied migrations for preview, then verify runtime backend access with a fresh browser. Save a linked sticky note and a notebook page. From Read, open a saved passage, select Still don't get it, edit and accept the draft. Reload Notes and verify all three, then verify one new review due in two days. Repeat in a private session to check isolation. Stage F waits for live confirmation.
- After refreshing the local development server and creating an ignored development-only signing secret, /api/notes now serves JSON. Confirmed the remaining local 500 comes from missing AMPLIFY_BACKEND_URL. Start the Amplify local backend or use a configured preview to test persistence.

## v3 Stage A — reliable saves and larger libraries (26 Dec)

**Status** — Tested locally. Live sign-off is outstanding. The preview needs all three migrations, including `20261226150000_save_notes.sql`, before serving this version.

- A single server-only PostgreSQL function now saves the note, idea and review in one transaction. Unchanged retries from the same editor reuse a visitor-scoped request ID. The server rejects an ID reused for different content. A new deliberate save gets a fresh ID.
- Each Notes tab loads 20 records at a time with a timestamp and ID cursor. The page selector requests only IDs and titles. The header reads only the due count and avoids replacing a new visitor cookie. Personal API responses use private, no-store caching. Review details load only the linked rows.
- All 39 automated tests, lint, typecheck and production build passed in a source copy without local secrets. The SQL regression in `tests/sql/notes.sql` verified rollback on failed scheduling, permissions, ownership, deduplication, and the first 48-hour review. Run it only against a disposable migrated database with `psql -X -v ON_ERROR_STOP=1 -f tests/sql/notes.sql`.
- An isolated Next.js test used the Amplify SDK, a local gateway for the /rest path, PostgREST 14.18 and PostgreSQL 15.20. Sarvam used the existing development mock. Confirmed all three note kinds saved and reloaded, cross-visitor access failed, 15 concurrent identical requests produced a single note and review, and 111 sticky notes loaded in six pages without gaps or duplicates. A separate database test sent 150 submissions for 50 visitors, ten visitors at a time, and found exactly 50 matching note, idea and review sets. These are correctness checks, not a production capacity estimate.
- Browser permission was declined. The live preview, real AI drafting, and phone experience remain unverified. Check the two runtime secrets by name, deploy preview and confirm all three migrations. Then repeat the live acceptance steps above. No Stage F code has been added.
