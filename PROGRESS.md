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
- Configure preview secrets, redeploy and verify live on a phone. Production has not been verified.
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

**Status** — Preview deployed with all three migrations. Runtime secrets and live notes verification are pending.

- A single server-only PostgreSQL function now saves the note, idea and review in one transaction. Unchanged retries from the same editor reuse a visitor-scoped request ID. The server rejects an ID reused for different content. A new deliberate save gets a fresh ID.
- Each Notes tab loads 20 records at a time with a timestamp and ID cursor. The page selector requests only IDs and titles. The header reads only the due count and avoids replacing a new visitor cookie. Personal API responses use private, no-store caching. Review details load only the linked rows.
- All 39 automated tests, lint, typecheck and production build passed in a source copy without local secrets. The SQL regression in `tests/sql/notes.sql` verified rollback on failed scheduling, permissions, ownership, deduplication, and the first 48-hour review. Run it only against a disposable migrated database with `psql -X -v ON_ERROR_STOP=1 -f tests/sql/notes.sql`.
- An isolated Next.js test used the Amplify SDK, a local gateway for the /rest path, PostgREST 14.18 and PostgreSQL 15.20. Sarvam used the existing development mock. Confirmed all three note kinds saved and reloaded, cross-visitor access failed, 15 concurrent identical requests produced a single note and review, and 111 sticky notes loaded in six pages without gaps or duplicates. A separate database test sent 150 submissions for 50 visitors, ten visitors at a time, and found exactly 50 matching note, idea and review sets. These are correctness checks, not a production capacity estimate.
- Browser permission was declined. The live preview, real AI drafting, and phone experience remain unverified. After configuring preview secrets and redeploying, repeat the live acceptance steps above. No Stage F code has been added.

## Stage A deployment update — 26 Dec, 20:55 IST

- Owner-reported preview deployment `05j1kradjf` in ap-south-1 succeeded. The backend reported READY, health and homepage returned HTTP 200, and all three migrations applied with none pending.
- The preview variable list was empty before deployment. Configure VISITOR_SECRET and SARVAM_API_KEY as secrets, then redeploy. Amplify supplies AMPLIFY_BACKEND_URL. A successful homepage check alone does not verify the Notes API.
- Security lint was skipped. This Mac has a verified psql 19.0 executable at `/Library/PostgreSQL/19/bin/psql` for the deployment's AWS_AMPLIFY_PSQL_BIN override. Confirm lint results, three saved note types after reload, and one review scheduled for the accepted AI note before closing Stage A.

## Reader redesign, stage 1 — document, chat and editable clips

The owner reported a successful preview deployment `5xs140t8ob` with three migrations. This stage needs a separate deploy and migration four. No AWS commands were run by the assistant.

- Photos and PDFs now open directly in a reader above the conversation. A private S3 integration retains originals by signed browser visitor. The fourth migration adds the optional original MIME type. Large photos use a reduced JPEG. Earlier readings and arXiv imports stay text-only. Without the integration the last file is temporary in the current tab. Profile deletion includes stored originals.
- Select text in a PDF text layer, OCR text, conversation or study tools and choose Sticky note or Notebook. The first line suggests a headline, editable before saving. Edit existing notebook pages and sticky notes in Notes. Source links survive edits.
- Chat accepts whole-reading questions and selected passages, with quick prompts, Markdown formatting, validated past-reading titles and a labelled general-knowledge fallback. Long documents use a bounded set of sections and disclose partial coverage. The latest 50 messages reload in order. A question and answer save together. Optional stuck detection can fail independently. Web search and voice are pending.
- Added the AWS SDK S3 client for server-side file access, React-PDF for selectable pages, and React Markdown with GFM for lists, tables and code. Generated HTML, images and outbound links are disabled.
- All 43 tests, lint, typecheck, production build and the PostgreSQL notes regression passed. Local checks used four migrations, Next.js, PostgREST and PostgreSQL with simulated S3 and model responses. Two visitors could not read each other’s originals, post to each other’s conversations or edit each other’s notes. Verified scoped deletion, 52 messages with the newest 50 returned, 15 duplicate retries yielding one AI note and 111 sticky notes across six pages.
- Playwright in isolated Chrome covered a two-page PDF, a photo, text selection, zoom, expand, sticky and notebook saves, editing an older notebook and reloading, chat history, AI note acceptance and formatted answers with an unsafe HTML fixture. Checked desktop and 320/375px widths and the night theme. A separate local production check opened the PDF and verified that a model failure leaves no orphan question.
- Preview verification remains open. Follow README Preview storage and deployment, then test new scans, reopening originals, real chat and note edits on the preview URL. Current accounts are signed browser visitors. Voice playback and microphone input have no controls in this stage.

## Reader repair — 27 Dec

Reproduced the reported slide question on preview with synthetic data, receiving HTTP 502. The old local build with the real Sarvam provider reproduced a 200 from 105B whose JSON omitted the three expected fields. Switched reading chat to strict structured output and separated the question from source data. Kept schema validation, bounded retry time, optional past readings and stuck detection, and added safe error messages for configuration, service and response problems. In isolated Chrome with local PostgreSQL and the real provider, the same question returned 201 and explained the slide. A follow-up requesting Hindi returned a mixed-language answer, Prism responded and four messages reloaded. Preview needs redeployment.

All 43 tests, lint, typecheck and production build passed. To check on preview, open a reading, ask what the slide teaches, ask a related follow-up and reload.

## Speech and listening — 27 Dec

- Integrated Bulbul v4 Flash and Saaras v4 through the server-side Sarvam client and signed visitor usage caps, with audio validation and private no-store responses. No new dependency. Recordings and playback use memory only. The browser stops recording at 27 seconds and leaves the transcript editable.
- Added reading, selection, answer, note, revision and quiz listening with pause, resume, speed and stop. Added speech entry for questions and quiz answers. See README for test steps.
- The real speech API round trip returned audio and transcribed a synthetic question. Isolated mobile-sized Chrome played generated audio, paused, changed speed, resumed and stopped. A generated signal fed through MediaRecorder produced the expected editable transcript with a US spelling difference. Sending happened only after an edit and a click. Cancellation sent no question. Physical microphone and deployed preview verification remain open.
- All 45 tests, lint, typecheck and production build passed.

## Append to notebooks — 27 Dec

- Manual note forms and reader selections can append titled sections to an existing notebook. Saved notes have an Add to notebook copy action. The title picker requests metadata in pages of 100. Appends check ownership, notebook kind, remaining capacity and the saved version before writing. No new tables or migration.
- Confirmed in isolated Chrome and PostgreSQL with 101 notebooks. Earlier text, title, header, footer, source link and section order survived. Copying a sticky kept the original. A different visitor saw no titles and could not append. Two writes based on one version yielded one success and one conflict. To test, use Save to in a new note or selection, pick a previous notebook, add a section, then reload.
- All 48 tests, lint, typecheck and production build passed. Repeated upload, PDF, formatted chat, notes, deletion, pagination and visitor isolation tests using local simulated services. A separate playback test with in-memory audio verified three chunks in source order, no autoplay, speed and pause controls, and typing after denied mic access.
- Latest three commits need preview deployment. No AWS commands run. No new database migration beyond the existing four.

## Teach it back — 27 Dec

Open a reading, start practice, explain it by voice or text and check the editable answer. Expand feedback for exact quotes and tap Listen on the follow-up. Opt out of scheduling before checking if desired. Exercises sample up to five ideas from the first 12,000 characters. Only clear misses enter revision. The new migration caches source ideas and serializes daily quota reservations. Delete my data includes these ideas.

50 tests, lint, typecheck and build passed. In isolated mobile Chrome against local PostgreSQL and real Sarvam APIs a partial water-cycle explanation covered one of three ideas, queued two and generated a follow-up. Another visitor received 404. The initial prompt missed two ideas, so selection now uses numbered evidence. This smoke test is not an accuracy benchmark. The preview needs redeployment.

## Translation — 27 Dec

Select text or open a note, revision or response, choose Translate and a target language. The original stays visible and remains the only source for verification. Playback honors the translation language. Long translations run one segment at a time with cancellation, daily caps and a remembered target. Mayura intermittently returned 500, so after one retry ASCII English input can use Sarvam Translate with explicit English source. No new package.

52 tests, lint, typecheck and build passed. Real Mayura eventually returned text in all six target languages. Verified Hindi selection in mobile-sized Chrome. Quality across languages and the fallback model still need wider evaluation.

## Accounts — 27 Dec

Visit /login for verified email registration, login, logout or Try demo. Google appears only when enabled on the backend. See ACCOUNTS.md. Phone is pending a decision. The existing transitive Amplify auth SDK is now an explicit pinned dependency for server session verification. The test compiler uses Node16 resolution for its package exports.

53 tests, lint, typecheck and build passed. Mobile Chrome opened registration and the guest demo. Using a local auth fixture with the real SDK, local PostgreSQL and the actual app routes, account A could neither read account B’s material or notes nor edit or append to its notebook. B’s original body survived. Live email delivery and OAuth require deployment and provider setup. No AWS commands run.

## Profile and appearance — 27 Dec

Signed-in visitors see a skippable setup once. Name and profession are editable in Profile, with 60 and 80 character limits enforced by the form, API and database. Delete my data now clears the profile. Appearance lives only in Profile. The document head reads the theme before rendering and CSS handles the system default.

54 tests, lint, typecheck and build passed. In isolated Chrome with two test sessions, verified first setup and repeat entry, saved details, Night across pages, isolation and deletion. Apply the profiles migration with the next deployment.

## Home and resume — 27 Dec

The brand opens Home and Read opens /read. Old reading links redirect. The new shelf shows three recent reads with local times. Book, research and PDF start the same reader with distinct defaults. The fourth entry is reserved for the following search stage. Motion uses CSS and IntersectionObserver with reduced-motion support. A proxy establishes the signed guest cookie before the first page starts parallel requests.

Apply the positions migration. Open a long reading, scroll, leave via the brand, then reopen the shelf entry. Real Chrome restored paragraph 15 at 670px and page 2 of a generated PDF at 225px after reload. Pagehide and hidden tabs use keepalive. Different owners and older timestamps could not overwrite a position. 55 tests, lint, typecheck and build passed. Phone sign-in was explicitly skipped.

## Learn anything — 27 Dec

Open /learn or expand the related web question under the reader. Only the question goes to Tavily. Sarvam can use the opening 2,000 characters of the current reading for context. Excerpts are untrusted, citations link only to retrieved HTTPS sources, and invalid output leaves the actual results available. Verify claims against the excerpts. The new aggregate budget records no user data. It stops at 1,000 Basic reservations per deployment and UTC calendar month.

57 tests, lint, typecheck and build passed. The approved real Tavily request returned five results but 105B gave three placeholders. Added a rejection test and revised the schema. Real 105B then produced two substantive explanations with valid source numbers against fixed example excerpts. No second live search was run. Tested the last allowed reservation and first denial in a rolled-back SQL transaction.

## Release checks — 27 Dec

The walkthrough caught a chat reply containing only ellipses. A subsequent test caught an echo of the question. Updated the prompt, validated both cases and bounded the retry to one. Rechecked Teach simply using the real 105B model and sample text. It produced a four-part explanation. Applied metadata-only errors to older routes. Scan handles now expire after two minutes and require the uploading workspace. The uploader could fetch a test job while another visitor received 404.

All 60 tests, lint, typecheck and build passed. The earlier preview accepted sticky, notebook and verified AI notes through Still don't get it, and listed all three after reload. The disposable visitor was cleared. Local concurrency checks admitted 60 of 70 simultaneous reservations. For 100 local notes reads in ten batches of ten, median was 12 ms, p95 was 53 ms and maximum was 75 ms. These are local smoke results only.

## Teach it back stability — 27 Dec

A repeat demo reached the selection model’s token limit on four sentences. Short readings with up to five substantial sentences now use those source sentences directly. Longer readings select titles and line numbers, with the actual evidence used for grading. This reduces generated output and avoids grading a generated paraphrase. The production build on localhost accepted a generated speech sample through Saaras, Prism identified one of four points, three misses entered revision and 105B asked about the missed benefit of retrieval. No microphone audio was used.

61 tests, lint, typecheck and build passed. To verify, try the sample from Home and explain only active recall. Review which points you can expand and where the next question directs you.

## Release package — 27 Dec

Repeated demo visits reopen the same sample per workspace. Source-only revision cards display the sentence once. Generated headlines avoid cutting words when space permits. All 62 tests, lint, typecheck and production build passed in a clean project copy. Rechecked account isolation, repeat demo access, stale writes and browser navigation. The repository page returned 200 without authentication.

The README, account guide and eval/SMOKE.md describe setup, how to try it and the limits of the evidence. The evaluation command completed. The author-labelled datasets and formal live latency dataset are missing. No labels were generated. A 52-second silent walkthrough of the local build with a generated speaker sample and the existing 15-second Document AI recording are available outside Git. The updated preview, real provider sign-in, physical microphone and submission remain separate. No AWS commands run.

## Google sign-in and preview setup — 27 Dec

Continue with Google now opens the validated Google URL in the original tab. On cross-origin callbacks, Home starts the same sign-in client as /login so the SDK can finish the return before Yaad verifies the session. Cancelling shows a retry message. Email and Try demo remain available when Google is disabled.

All 65 tests, lint, typecheck and production build passed in an isolated copy. Chrome exercised the real SDK with a simulated provider, one resume or code exchange per callback, cancellation, invalid redirects, session checks through the production Next.js route and sign-in after reload. The preview config helper was tested with a dummy ID. No dependency changes or AWS commands.

Follow ACCOUNTS.md to configure Google, use the generated preview config on each deploy and verify a real Google login. Set the Tavily runtime secret as described in README.md and check linked results at /learn. Live provider verification and the preview deployment are pending.

## Direct answers and web facts — 28 Dec

Reproduced the reported question about how carbon forms. Tavily returned mixed results. The old 105B prompt allowed an empty lesson with HTTP 200 when evidence was insufficient. A combined prompt sometimes led with coal formation or carbonation.

Learn Anything, the related-question form and Ask Yaad now share one 105B answer flow. Search runs separately. The answer uses the reading when relevant and supports headings, steps, lists and scrollable tables. Listen and Translate receive the text without table syntax. Web lookup is on by default for questions in Read, with a visible opt-out. Reading shortcuts skip search. Only the submitted question goes to Tavily. Search failures and limits leave the answer intact.

The server keeps up to two short source sentences and their HTTPS links. It checks for an exact highlighted phrase and a separate word from the question first. Otherwise 105B can select sentence numbers in a separate call. The ninth migration stores the result on assistant messages, under the existing owner and deletion rules. No new dependencies.

The last live 105B response named the triple-alpha process but misstated a stellar stage. The selector missed a useful sentence. The final wording and matching changes were tested offline. Replaying the recorded opening with the saved public results recovered the correct 105-character sentence and link. This checks matching, not general scientific accuracy.

All 71 tests, lint, typecheck and production build passed in an isolated copy. Nine migrations applied to disposable PostgreSQL and the SQL notes test passed. Chrome with simulated providers checked mobile and desktop layout, links, reload, guest separation, opt-out, reading shortcuts, missing results, a search failure and the related form. No AWS commands run.

After deploying with the Google preview config, ask the same question in Learn Anything and Read. Check the exact term, short quote and link, then reload Read. Turn off Include web facts and ask a private question with sample data. Live preview verification remains pending.

## Chat recovery — 28 Dec

Reproduced the screenshot message using truncated JSON and a complete plain Hindi answer. The former parser also accepted syntactically valid output marked as cut short. There are no request logs for the exact preview failure. The answer path now checks finish reasons, accepts plain Markdown and retries one incomplete answer with a shorter request. It never retries filtered content. Structured study tasks still require valid JSON. An in-flight guard keeps a double click from creating two chat turns. Server logs record failure categories without document text.

All 75 tests, lint, typecheck and production build passed. In local Chrome against disposable PostgreSQL, all four quick prompts recovered from simulated first-response cutoffs, with one saved turn per action. One real 105B call with invented reading material returned a Hindi explanation. To test after deployment, click each quick action once and reload the chat. No AWS commands run.

## Multilingual study and speech — 28 Dec

The two-language restriction was in the upload UI, API, stored material validation and PostgreSQL. Translation and playback also had a six-code allowlist. The new migration accepts all 22 scheduled Indian languages and English and stores translated replies with their owner-scoped messages. Read and Learn Anything have an answer selector. Speech input accepts explicit Saaras languages or automatic detection. Confirmed transcripts in the additional languages can supply translated context to 105B. Translation keeps the original available. Source checking and grading still use the original text.

Bulbul handles 11 direct playback codes. For the other 12, the player uses a matching local device voice if available. Otherwise the student can explicitly translate for Bulbul playback. No remote browser voice is selected. No new dependencies or AWS commands.

82 tests, lint, typecheck and production build passed. The tenth migration ran on a disposable database with existing material. All 23 supported codes were accepted and an unknown code was rejected. See eval/SMOKE.md for live Malayalam, Odia and Urdu samples and the browser checks. Other languages still need real-speaker review. After deployment, choose a document language, select Answer in, try Speak and edit the transcript, then play the reply and reopen the reading.

## Check preview guest isolation and guard stale library responses — 28 Dec

Added a read-only smoke test. Run node scripts/smoke.mjs with the preview URL. Home, Login, Read and Learn responded. Six concurrent independent guest reads were empty and uncached. The slowest took 5.78 seconds. This is a small sample, not a capacity benchmark. All 82 tests, lint, typecheck and build passed. Real Google consent and migration status require separate verification.

## Personalise the daily study plan and tutoring — 28 Dec

Home prioritises due reviews and recent gaps and shows saved connections. Try Teach it back then return home. Latest coverage is stored per reading without audio. Tests, lint, typecheck, build and local PostgreSQL migration passed. Preview on previous build passed sample OCR, chat, speech round trip, teach, guest isolation and cleanup.

## Coach learners over three teach-back rounds — 28 Dec

Start practice, speak or type, check, then answer a follow-up. Only learner responses contribute to cumulative grading. Finish for the coverage recap. Rounds stay in memory. 84 tests, lint, typecheck and build passed.

## Organise notes and compare saved readings — 28 Dec

Highlight a short sentence for a flashcard in Sticky notes. Save a subject, filter by folder or use Print / Save PDF. Search Library for chats, notes or readings. Select two or three readings for a comparison of their opening excerpts. 86 tests, lint, typecheck, build and two disposable database scripts passed. Chrome checked comparison, folder lookup, search and tutoring with simulated providers.

## Polish mobile study controls and document release verification — 28 Dec

Check the Home map, keyboard navigation for folder and print actions and the last tutoring round, which skips an unused model call. 86 tests, lint, typecheck and production build passed. Local Chrome exercised both colour preferences, flashcards, print view, three-round recap and guest isolation. Evaluation ran with no labelled datasets. Deploy the Google preview config and verify all 12 migrations before the live walkthrough.

## Add a 24-hour memory challenge alongside spaced revision — 28 Dec

Check an explanation with scheduling enabled. After 24 hours open Revise, recall without hints, then compare coverage. One challenge per reading uses the initial enabled check. Atomic scoring preserves review dates and queues new misses. 87 tests, lint, typecheck, build, three SQL suites, local smoke and Chrome passed with simulated Prism and a shifted test deadline. Deploy all 13 migrations. No AWS commands run.

## Bound related-reading retrieval and overlap chat lookups — 28 Dec

Migration 14 returns up to three matching excerpts from the 20 latest other readings. Chat reads six previous messages for inference and fetches preferences, history and earlier matches in parallel. Test with two related readings. SQL suites and 87 tests, lint, typecheck and build passed. Live preview memory probe still returned the pre-challenge shape.

## Streaming answers — 28 Dec

Read chat, Learn anything and Compare readings now show the answer as Sarvam 105B writes it, with a Stop button. A stopped answer is removed and the question stays in the box.

- 105B streams plain Markdown. The old JSON wrapper sometimes spent its token budget inside `cited_source` and invented links. Notes, quizzes and other structured tasks still use validated JSON.
- On v2 raw HTTP, `reasoning_effort: null` still spends tokens on hidden thinking. The string `"none"` stops it. In one probe with a 600-token limit, null returned no visible text and none started in 0.5 s.
- Prism, not the tutor, now decides whether a finished answer stays within the reading. If that check fails the answer says so.
- The rules and reading come first in each prompt and the question last, so Sarvam can reuse its prompt cache. Logs now include first-token time and cached tokens. In live probes 544 of 592 and 3,040 of 3,085 input tokens were cached on follow-ups. The docs list session affinity for gemma4 only, so it is not used.
- Chat reads the page, history, profile and related readings in parallel before reserving usage.

93 tests, lint, typecheck and build passed. 14 migrations and three SQL suites ran on a disposable PostgreSQL 16. Chrome checked growth, Stop, saving and reload with real 105B and Prism on sample text. The Amplify server bundle, run locally, delivered one answer in 132 pieces. To test after deployment: open the demo, choose Teach simply, watch it write, ask another question and press Stop, then reload. Whether the live CDN also passes pieces through still needs checking on the preview. No AWS commands run. No new dependencies or migrations.

## Sarvam-like look, Day and Night — 28 Dec

The owner asked for Sarvam's look and its Day and Night colours, which replaces the navy token table in AGENTS.md. Sarvam's logo and artwork are not used.

- `app/theme.css` holds every colour. Day follows sarvam.ai. That site has no dark theme, so Night follows docs.sarvam.ai (`#121212`, `#1b1b1b`, peach `#ffb086`).
- Matter and Season Mix are commercial. Figtree and a slimmed Source Serif 4 stand in, both under the Open Font License, served from our origin at 53 KB together. Indian scripts use the device's fonts.
- Pill buttons, serif headings, centred pages and a CSS sunrise on Home. The header clears over the sunrise and frosts on scroll where scroll-driven CSS is supported.
- Profile → Appearance is now System, Day or Night. System follows the device again after a manual choice.
- Home explains the three steps and names the Sarvam product behind each.

93 tests, lint, typecheck and build passed. Chrome checked all pages at 1280 and 375 px in both themes with no sideways scroll or browser errors, and no colour flash with a saved theme. To test: open Profile, choose Night, visit Home, then choose System and switch the device theme. No new dependencies.

## Dictate for notes — 28 Dec

Sticky notes and notebook pages have a Dictate button. Sarvam Dictate removes fillers and false starts, writes notebook points as bullets, suggests a title when the field is empty and uses the linked page to spell names and terms. The text stays editable and nothing saves until Save note. Recordings share the 27-second limit, the daily cap and the no-storage rule. If Dictate cannot tidy a clip, the form says the words are unedited.

Teach it back, quizzes and chat keep Saaras. Tidying an explanation would hide the mistakes Prism needs to find.

94 tests, lint, typecheck and build passed. Chrome used a fake microphone with generated English speech against the real API. The note appeared 2.9 seconds after recording stopped, saved and survived a reload. A generated Hinglish clip was checked through the API. A physical microphone still needs testing. To test: Notes → Notebook → Dictate, speak, stop, edit, save. No new dependencies or migrations.

## Live tutor with Sarvam Voice Agents — 28 Dec

Teach it back has **Talk it through live**. The agent receives the reading and its key ideas, asks about them aloud and shows a transcript. When the call ends, the student's own words go into the editable answer box and Prism checks them as usual. Yaad stores no audio. The feature is hidden until the three agent ids in VOICE_AGENT.md are set.

- The browser asks our server for a call. The server ignores ids sent by the browser, counts the call against the daily cap and returns Sarvam's single-use address. The key stays on the server. The dashboard's widget snippet is not used because it carries the key in the page.
- `@sarvam/voice-agents-sdk` 0.0.42 is the official SDK, loaded only when a call starts. It lists Node as a peer dependency, so `.npmrc` turns off automatic peer installs. Otherwise npm adds a second Node that takes over project scripts.
- The SDK's docs import `Role` from its browser build, which does not export it. The code compares the value instead.

96 tests, lint, typecheck and build passed. Chrome ran the real SDK against a simulated Sarvam voice server: connect, microphone audio, four turns, hang-up, then real Prism grading. No real agent has been called yet. That needs the owner's agent ids. No migrations.

## Speed, reliability and evidence — 28 Dec

- Comparing old and new code on the same prompts showed the previous release, still on the preview, failing 6 of 18 study questions with "The reply was cut short". The streaming version failed none.
- Listening now prepares the next section shortly before the current one ends. The silence between sections fell from about 2 seconds to 20 ms.
- `node eval/latency.mjs <site>` times real answers on a deployed site with a disposable guest and deletes its data. Add `--save` to feed `npm run eval`.
- README has a Speed and scale section with measured results and their limits. eval/SMOKE.md has the details.

97 tests, lint, typecheck and build passed. Next: deploy with all 14 migrations, run the latency script on the preview, set up the voice agent from VOICE_AGENT.md, and add the author's labelled evaluation data. No AWS commands run.

## Live check of the release — 28 Dec

The preview now runs the streaming release. Streaming, Dictate, Teach it back, both themes and guest isolation passed on the public site. First words arrive at a 577 ms median, down from 940 ms, and 12 of 12 study questions finished. Real timings are in eval/data/latency.jsonl and eval/RESULTS.md.

The check found that a stopped answer reappeared after a reload, because Amplify does not pass a browser disconnect to the server. Stop now removes that turn when it arrives, through an owner-scoped DELETE on the chat route. 97 tests, lint, typecheck and build passed, with a Chrome check on a local build. To test after the next deployment: ask a long question, press Stop, wait five seconds and reload. No migrations or new dependencies.

## Recall before reveal, exact quiz gaps and evaluation — 28 Dec

- **Revise** shows a cue, takes a spoken or typed answer, then reveals the note. Prism suggests Strong, Partly or Wrong and the student decides. "I don't remember" reveals it without a check. Titles cut from the answer show only their first three words.
- **Quiz** stores one to three key points per question. One Prism request returns the score and says which points were covered. Generation now uses three fixed slots and numbered lines, retries once, and lets Prism decide whether a page is study material. It used to return one question or unreadable output most of the time.
- **AI notes** pick a numbered line as evidence. Before this, 4 of 9 English drafts had a quote that was not in the page and could not be saved.
- **Evaluation** has 140 unlabelled cases with model scores. The author runs `npm run eval:label`, then `npm run eval`. Labels were not generated.

102 tests, lint, typecheck and build passed. 15 migrations and three SQL suites ran on a disposable PostgreSQL 16. Chrome exercised both flows with real models. Migration 15 adds `questions.key_points` and must be applied with the next deployment. To test: open the demo, create a quiz and give a partial answer, finish Teach it back, then Revise → Skip ahead and answer a card. No new dependencies.

## Quizzes and notes in plain text — 28 Dec

The live check after deployment made a full quiz in only 5 of 8 tries. In JSON mode 105B sometimes writes blank lines until it reaches the limit. Quizzes and AI notes now use plain labelled lines, parsed in `lib/labelled.ts`. Every 105B call sends `reasoning_effort: "none"`. Through the app's own code 104 of 104 generated quizzes, notes, key ideas, follow-ups, summaries and connection reasons succeeded without a retry. AI notes and Stop passed on the live site before this change.

103 tests, lint, typecheck and build passed, with Chrome checks on a local build. To test after deployment: create quizzes on two readings and draft a note with Still don't get it. No migrations.

## Cover 14 foreign keys and verify the catalog before deployment — 28 Dec

Migration 16 adds 14 leading-key indexes. tests/sql/indexes.sql checks the catalog for missing FK coverage. All four disposable SQL suites, 103 tests, lint, typecheck and build passed. Includes the previously tested stream affinity changes and usage-only event regression test. Check deployed coverage via db lint.

## Patch Better Auth and ship the pinned browser-only Sarvam SDK — 28 Dec

Fresh npm ci, full and production audits (zero findings), 104 tests, typecheck, lint and build passed. Chrome ran the official browser code with fake microphone and an isolated test WebSocket, verifying Start call, End call and student-only transcript handoff. Real agent and Google sign-in still need live verification. See VOICE_AGENT.md for SDK provenance and update steps.

## Discover related readings once per upload with verified private excerpts — 28 Dec

First open of a new non-demo upload claims a check. Earlier material without notes can match, as can past ideas. Strong matches display quotes, a reason and a link back. Feedback updates the Home map. Try two related readings then reload. All 17 migrations and five SQL suites passed on a clean local database. 106 tests, lint, typecheck, build, smoke and mobile Chrome checks passed. Simulated Prism and 105B verified five concurrent opens claim only one check, a second visitor is denied, and dismissed connections leave the map. No live model quality claim.

## Ask about a photo — 29 Dec

Read → Photo now has separate Take photo and Choose from gallery buttons. Camera access starts on tap, prefers the back camera, requests no microphone and stops on capture, cancel, navigation or hiding the tab. Review, retake or remove the photo before choosing Read photo and ask. Both paths use the existing image validation, Document AI and private reading flow. Learn anything links to the same picker.

In an isolated Chrome build with a simulated camera, capture, cancel during permission, permission denial, the device camera fallback and gallery selection passed. The JPEG was sent only on confirmation. A simulated OCR response led to a real local PostgreSQL save and the original photo opened above the chat. A physical phone still needs checking. 106 tests, lint, typecheck and build passed. No new dependencies or migrations.

## Preferred answer language — 29 Dec

Migration 18 adds an optional answer language to the existing owner-scoped profile. Set it when joining or under Profile, then use Answer in to change replies in Read or Learn anything for this visit. Match my question also works when the profile has a saved language. The microphone and document language stay independent. The server uses the existing tutor context lookup when a request arrives before the profile loads. Deleting the profile clears the preference.

108 tests, lint, typecheck and production build passed. Applied all 18 migrations on a disposable database, including an existing profile before migration 18, and ran five SQL suites. Two test users with a local identity service kept independent preferences. Chrome checked guest persistence, typed and simulated voice inputs, switching, a delayed preference response, Learn anything, reload and profile deletion. Sarvam responses were simulated. No new dependencies.

## Make typing obvious in the reader — 29 Dec

The original and the conversation now have one panel each. Ask Yaad puts the outlined question field and pencil above the shortcuts. The Answer in menu, Speak, Send and web controls stay together. Older conversations have a jump to the input. Teach it back and related readings use simple dividers below chat. Learn anything shares the same question field. Existing Day and Night themes and fonts are unchanged.

Try Read → Photo or Load sample demo, type a question, change Answer in and send. Highlight a passage and choose Ask. Check the same page in Night mode. On a local production build Chrome checked seven widths from 320 to 1280 px, PDF page switching, original and text views, focus, Shift+Enter, passage selection, shortcuts and the study controls. A narrow PDF toolbar was adjusted after the first pass to keep typing visible. 108 tests, lint, typecheck, production build, local smoke and account isolation passed. Camera, microphone, OCR and provider responses used test fixtures. No new dependencies or migrations in this stage.

## Submission fixes · 29 Dec

Reader web search starts off and resets after each successful web question. Learn anything restores the last completed standalone lesson per workspace and supports clearing it. Migration 19 adds last_lessons. Teach-back filters copied solutions and numeric hints. Brief sentence requests limit streamed and saved prose. Notes and source tabs support arrow keys. Live calls require a separate SARVAM_AGENT_API_KEY from the agent workspace as well as the three IDs. The previous deployed call failed at authentication and the real connection needs retesting.

110 tests, lint, typecheck, production build, 19 disposable migrations, five SQL suites, local smoke and two-account isolation passed. Local Chrome checked lesson recovery and deletion with a simulated stream, keyboard tabs, opt-in search and the disabled tutor. Recomputed the author's grading results in an isolated copy and verified agreement. To test, refresh Learn anything after a successful search, clear it, then check a second guest sees nothing.

## Full PDF books · 29 Dec

Read → Book opens a PDF from the device using the existing PDF.js worker. The viewer requests small ranges, limits concurrent reads, renders one page, supports page jumps and flowing text, and restores the last page when the same file is chosen again in that browser and workspace. No whole-book cloud upload. Study saves an individual page, and Scan uses the existing OCR pipeline for a single rendered image. The existing chat, selection, notes, quiz, connections and teaching controls work on the saved page. No additional dependency or schema change. The deployment still needs migration 19 for saved lessons.

112 tests, lint, typecheck, production build, disposable account isolation, smoke and Chrome checks passed. See eval/SMOKE.md for measurements and limits. Try a book larger than 5 MB, jump to a later page, close and reselect it, then highlight text and choose Save page and ask. After deployment run the smoke script against preview and verify Google sign-in and a real live tutor call. The owner will provide the public video link.

## Live tutor diagnostics · 29 Dec

Preview returned 200 for practice and setup, then 403 on the address request before any WebSocket opened. The deployed route combined provider 401, 403 and 404, so the original cause is unresolved. The test guest was cleared. The updated client displays distinct safe messages for key rejection, billing, access, agent lookup, limits and disconnects. Cancelling during setup releases the call and late events cannot replace the next transcript.

113 tests, lint, typecheck and production build passed. In local Chrome the actual SDK and server route handled simulated 401, 402, 403, 404 and 429 responses. A simulated successful call received the reading context and returned only the student's words. After deploying, try Start practice → Start call with a title different from the agent default. See VOICE_AGENT.md for the checks. Live success is still unverified.

## Unified Book or PDF · 29 Dec

One home card and file picker now serve both routes. Existing PDF links redirect to the book reader. Files up to 5 MB and 10 pages show a continuous local preview with whole-document study on confirmation. Larger or longer files load on demand. Both views share the same PDF.js worker and file handle. No new dependencies or migrations.

114 tests, lint, typecheck, production build, all 19 disposable migrations, five SQL suites, local smoke and account isolation passed. Chrome checked the 10/11-page boundary, the old link, scrolling, optional per-page mode, invalid files and the 240-page book. It read 2,136,973 of 15,522,701 bytes on opening and restored page 175. Tested the camera, language controls and responsive layouts with simulated services. Try Read → Book or PDF with a short PDF, then a full book. No upload until an explicit study action.

## Hackathon repository and guest walkthrough · 29 Dec

The README now starts with the Read More Books track, live guest path and example question. Linked reading, architecture and deployment guides preserve the detailed instructions. The Sarvam table points to all eight integrations. The template covers optional web search, workspace calls and storage. Local Amplify state, private environment files and key files are ignored. Visitor tests generate temporary signing material.

Clean checkout with Node 22 and npm ci passed 114 tests, lint, typecheck and build. The grading report matched after excluding the timestamp. The public form, repository and live app opened in fresh private Chrome sessions. Try demo opened a sample reading, the Book or PDF link opened the picker and Skip ahead 3 days made one sample review due. Guest data was cleared. No new model calls or migrations. The project owner is supplying the video and submitting the form.
