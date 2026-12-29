# Yaad

**Read it. Teach it. Remember it.**
Sarvam Year-End Hackathon 2026 · Read More Books

A student can understand a textbook page with help and still struggle to explain it after closing the book. Yaad lets them explain the idea aloud, compare their explanation with the original and return to the parts they missed.

[Open preview](https://preview-4vg2--yaad.amplify.app) · [Verification report](eval/SMOKE.md) · [Account setup](ACCOUNTS.md)

The preview is deployed separately from Git. This README describes the release on main.

## Read a full book

Open [Book or PDF](https://preview-4vg2--yaad.amplify.app/read?mode=book) and choose a PDF on your device. Yaad checks its size and page count locally.

- **Up to 5 MB and 10 pages** open in a continuous scroll. Choose **Read PDF text** to send the document to Sarvam and save the reading, or continue on your device page by page.
- **Above either limit**, Yaad loads pages as you read. Jump to a chapter by page number, switch to flowing text or zoom the original. Open the same file again in the same browser and workspace to resume. The browser keeps a local bookmark and references to pages you studied. It does not keep a second copy of the book.

- **Browse** uses PDF.js byte ranges and renders the current page. Books bypass the 5 MB and ten-page cloud upload limits. Device memory, file layout and PDF support still matter. Use an unlocked PDF. A damaged index may require reading much more data.
- **Study this page** saves the filename with the page number and the current page’s text to Library. Use the same chat, highlights, notebook, Teach it back, quiz and revision tools as for a scan. Study tools see the saved page, not the whole book. **Listen** sends text for speech only on request.
- **Scan this page** sends one rendered page to Document AI for a scan without usable text. Only the resulting text and page title go into Library. Private cloud originals remain available for normal uploads.
- **Delete my data** clears the workspace and local bookmarks on this browser. Clear site data separately on other devices.

## Try it in a minute

1. Choose **Try demo** on Home. The sample uses original text about remembering what you read.
2. Choose **Listen** or **Teach simply**. In Text, highlight a passage to ask about it, translate it or save it to an existing notebook.
3. Open **Teach it back** and choose **Start practice**. If the live tutor is set up, choose **Start call** and talk it through instead. Close the text. Explain active recall in your own words, then check the editable transcript.
4. Choose **Check explanation**. Expand a missed idea to compare it with the exact sentence. Listen to the follow-up and add one missing detail. Choose **Finish session** to compare rounds.
5. With revision enabled, clear misses appear in Notes and become due in two days. Uncertain results are marked **Needs a check**. Revisiting the same missed idea does not create another scheduled note.

## Study tools

| Page | What students can do |
|---|---|
| Home | Resume one of three recent readings at a saved paragraph or PDF page. Use the daily plan and follow links between related ideas. |
| Read | Read a full PDF locally, scan JPEG or PNG, upload a short PDF (10 pages, 5 MB) or import an arXiv paper. View the original when available, chat, summarise, take a quiz and practise recall. |
| Learn anything | Ask by text or voice, read or listen to a direct explanation and check short supporting facts against their sources. |
| Library and Notes | Search readings, saved chats and notes. Compare up to three readings. Organise notes into subject folders and print or save a PDF. |
| Revise | Recall a due idea by voice or text before the note appears. Prism suggests a result and the student decides. Reviews follow a 2, 3, 7, 14 and 30 day schedule. Partial recall repeats an interval. A miss resets it to two days. |
| Profile | Edit name and profession, choose a theme, inspect activity and weak ideas, sign in or delete workspace data. |

## Sarvam integrations

| Product | Use in the app |
|---|---|
| Document AI · sarvam-vision-v1 | Extract page text and layout from images and PDFs in 22 scheduled Indian languages and English |
| Sarvam 105B | Stream answers as they are written, draft notes, create quizzes, choose evidence and write follow-up questions |
| Sarvam Prism | Check each teach-back idea, grade quiz answers, check whether an answer stays within the reading, detect confusion and link to past ideas |
| Dictate | Turn a spoken note into tidy text with a suggested title, using the linked page to spell names and terms |
| Voice Agents | Interview the student aloud about the reading, then hand their words to Prism. Optional [workspace setup](VOICE_AGENT.md). Live authentication still needs verification |
| Bulbul v4 Flash | Speak passages, answers, notes and follow-up questions on tap in 10 Indian languages and English |
| Saaras v4 | Transcribe spoken questions, explanations and quiz answers in all 23 languages into editable text |
| Mayura / Sarvam Translate | Translate alongside the original using Mayura for 11 languages and Sarvam Translate for the wider set of 23 |

Teach it back keeps Saaras rather than Dictate. Dictate tidies what was said, which would hide the mistakes Prism has to find.

## Speed and scale

Measured on 28 December with invented text. The model rows compare the previous release with this one on the same prompts. They are small samples, not a benchmark.

| What a student notices | Before | Now |
|---|---|---|
| First words of an answer, short reading | 1.2 s median, whole answer at once | **0.4 s** median |
| First words of an answer, 15,000-character reading | 1.4 s median, whole answer at once | **0.5 s** median |
| First words on the deployed site, five short questions | 0.94 s median, 3.2 s slowest | **0.58 s** median, 1.2 s slowest |
| Study questions that ended in an error | 6 of 18 | **0 of 18** |
| Quizzes with three questions and real quotes | 0 of 6 | **24 of 24** |
| AI notes with a quote from the page | 14 of 18 | **24 of 24** |
| Silence between sections when listening | about 2 s, the time to generate one | **0.02 s** |

The deployed row is the full trip through the public site, measured with `node eval/latency.mjs https://your-site`. The other rows are from a server to Sarvam and back.

- **Streaming.** Sarvam's stream passes through the server to the page piece by piece. **Stop** frees the page at once and removes the unfinished turn from the chat. Amplify does not tell the server that a browser has left, so the model still finishes that answer in the background. On the deployed site one answer arrived in 146 pieces.
- **Prompt cache.** Sarvam keeps the KV cache on its servers and reuses the matching start of a recent prompt. Yaad puts the rules and the reading first and the question last. Follow-up questions reused about 85 to 99% of their input tokens, including new questions about a long document. Each log line records `cachedTokens` and `firstTokenMs`.
- **Plain text over JSON.** In JSON mode 105B sometimes padded a reply with blank lines until it hit the limit. Chat, quizzes and AI notes now ask for plain text that the server parses and checks. Quiz writing went from 15 of 24 good replies to 24 of 24, and the slowest from 6.1 to 1.9 seconds.
- **No hidden thinking.** `reasoning_effort: null` still spent 600 to 700 tokens on hidden reasoning in our tests. The string `"none"` stops it.
- **Database.** Every query is limited to its owner, and lists use indexes that start with the owner. Notes load by cursor. Related readings are matched inside PostgreSQL and return at most three short excerpts. Chat runs its four reads together.
- **Many users.** The server keeps no session in memory, so any copy can answer any request. Daily caps are reserved in one database transaction, so simultaneous requests cannot overspend. On one development machine with 15 ms added to each database call, 100 guests made 500 reads at once with no failures and a 598 ms p95. Twelve answers streamed at once with real models, also with no failures. This is not a production capacity figure.
- **When something fails.** Search, translation, personalisation and the Prism check can each fail without losing the answer. The page says what is missing.

## A practice session

1. Select a phrase or short sentence in Text and choose **+ Flashcard**. Yaad hides a long word locally. Open **Notes → Sticky notes** to reveal the answer or edit the prompt.
2. Practise for up to three rounds and 2,500 characters total. Starting the microphone stops playback. Review each transcript before sending. Only your explanations count towards coverage. The recap lasts until you leave or restart. Home keeps the latest coverage per reading.
3. Return to Home for up to three suggestions. Due reviews come first, then missed and uncertain ideas from your twelve latest checks. The map shows up to six saved connections. A profession in Profile helps tailor examples.
4. Compare two or three readings in Library. The model receives the opening 4,500 characters of each. Search is literal and returns up to 40 recent matches. In Notes, expand **Subject folder** to file a note or use the browser’s **Save as PDF** print destination.

## 24-hour memory challenge

The first Teach it back check with revision enabled starts one challenge per reading. The database fixes the initial score and unlock time. Extra practice leaves both unchanged. Existing readings qualify on their next enabled check. No historical scores are backfilled.

After 24 hours open **Revise → Start challenge**. Explain the reading from memory by voice or text, edit the transcript and submit once. Prism checks the same ideas. Expand the comparison to see covered, missed and uncertain ideas. Only covered ideas count towards the percentage. This measures coverage on two attempts, with any intervening practice, and cannot establish long-term retention.

Confirmed misses enter the regular spaced queue. Existing reviews keep their dates and intervals. Revise shows the next 50 challenges and the latest ten comparisons. Deleting the reading removes its challenge. The test in `tests/sql/memory.sql` uses a disposable database and rolls back its fixtures.

## Automatic connections

Open a newly saved scan, PDF or imported paper. **Connects to** checks for related ideas while you read. Open the previous reading to revisit it, or choose **Not related** to remove that connection from the Home map. Older readings retain a manual **Find connections** action.

The database claims one automatic attempt per new non-demo reading. With no earlier candidates it uses no model credits. Otherwise it reserves one study action. It samples up to 100 prior ideas and reading openings in the same workspace, finds an overlapping passage anywhere in the new document and asks Prism to select a match or none. A score of at least 0.45 triggers a short 105B explanation. The database checks ownership and both exact excerpts again before saving. The explanation is model-generated. If the request fails, the original reading stays available and the reader can retry manually.

## How it works

```mermaid
flowchart LR
    Browser --> Routes[Next.js routes]
    Routes --> Session[Check account or signed guest]
    Session --> DB[(Owner-scoped PostgreSQL)]
    Session --> Files[Optional private S3]
    Session --> Budget[Reserve usage]
    Budget --> Speech[Saaras and Bulbul]
    Budget --> Tutor[105B and Prism]
    Budget --> Text[Document AI and translation]
    Budget --> Search[Tavily for web questions]
```

The Next.js server verifies an Amplify session or a signed guest cookie before reading private data. PostgreSQL stores text and study state with a workspace owner. Browser roles cannot directly access the new tables. The app checks ownership again for private S3 objects and temporary scan handles. See [account isolation testing](ACCOUNTS.md).

- **Reading position.** The reader saves during scrolling and on navigation, page hide and tab visibility changes. Older updates cannot replace newer ones. The last network request is best effort if the browser or device shuts down abruptly.
- **Checked answers.** After an answer is written, Prism compares it with the text the tutor was given. Answers that go further are labelled, and so are answers it could not check. This is a judgement by a model, not proof.
- **Evidence.** Original sentences supply the teach-back rubric. Short readings use up to five substantial sentences directly. Longer readings sample up to five ideas from the first 12,000 characters. For quizzes and AI notes the model picks a numbered line and the server copies its text, so a quote cannot be reworded. Each quiz question also stores one to three key points, and Prism checks them separately to name the one that was missed. Translation never changes grading inputs.
- Sarvam 105B answers questions in Learn Anything and Read using general knowledge and the supplied reading context. It can format steps, lists and comparisons. The answer is independent of web results, so it can still be wrong or out of date.
- Tavily Basic receives only the typed or voice-confirmed question (3–300 characters). In Read, **Include web facts** defaults off. Checking it applies to one successful question. Learn Anything saves only the last completed standalone lesson per workspace, with a clear button. The four reading shortcuts skip search. Learn Anything and the separate related-question form always request search.
- Yaad looks for a short sentence matching a highlighted term and the question subject. Otherwise a separate 105B call can select up to two sentences by number. **From the web** shows the original quotes and HTTPS links. Check the links for context. The match does not verify the whole answer. Search failure, irrelevant results and the monthly cap leave the main answer intact. Saved reading chats retain the displayed facts with the message.
- **Limits.** Database transactions reserve 60 study actions per workspace and 600 per deployment per UTC day. A study action may involve multiple model calls. Search also has a ceiling of 1,000 reservations per deployment per UTC calendar month. Provider use outside this deployment is separate. Failed requests can consume a reservation.
- **Failure handling.** All Sarvam calls go through the server client with timeouts, bounded retries, validation and metadata-only logging. The UI renders formatted text without raw HTML. Notes use idempotent saves and version checks. Audio stays in memory.
- **Private originals.** Without S3 the last uploaded original is temporary in the current tab. Its extracted text persists. With S3, the server checks the owner before returning the file. Older text-only readings and arXiv imports do not have original files.

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:** Copy `.env.example` to `.env.local` (or `.env`) and fill in:
   ```bash
   SARVAM_API_KEY=your_sarvam_key
   VISITOR_SECRET=a_random_string_at_least_16_chars
   AMPLIFY_BACKEND_URL=local_backend_endpoint
   AMPLIFY_BACKEND_PUBLISHABLE_KEY=local_publishable_key
   TAVILY_API_KEY=optional_for_web_search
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
   Apply all nineteen migrations in order. They install the study tables, atomic note saves, private file metadata, teach-back and usage reservations, profiles, positions, the search budget, supporting facts, multilingual replies, study plans, workspace search, memory challenges, related-reading search, quiz key points, foreign-key indexes and automatic connections. Migration 18 adds a nullable answer language to each existing profile. Migration 19 saves the last completed Learn anything lesson per owner. For a disposable test database, run `psql -X -v ON_ERROR_STOP=1 -f tests/sql/notes.sql` with the test database selected. The SQL test rolls back its fixtures.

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

Keep SARVAM_API_KEY and VISITOR_SECRET in the environment's server secrets. Preserve the current visitor secret to keep existing guest cookies valid. Paste the [Tavily key](https://app.tavily.com/) at the hidden prompt. The lesson and reading chat routes read this secret at runtime.

```sh
aws amplifygen3 var set TAVILY_API_KEY --secret --scope ALL --env preview --region ap-south-1
```

**For Google sign-in, use the [Google preview deployment commands](ACCOUNTS.md#4-deploy-with-google-every-time) every time.** Complete the one-time [provider setup](ACCOUNTS.md) first.

For an **email-only** deployment, the command below applies pending migrations and publishes the release with Google disabled. Adjust the local PostgreSQL client path on other machines.

```sh
AWS_AMPLIFY_PSQL_BIN=/Library/PostgreSQL/19/bin/psql aws amplifygen3 deploy --env preview --region ap-south-1
```

Upload a two-page PDF. Switch pages, zoom, toggle Text, select a passage, save it to Notebook, then reload the reading and confirm the original opens. Ask for a simple explanation and a related example. Select text from an answer and save a sticky note. Edit both titles and bodies in Notes and reload. Use a separate test visitor to verify file access is isolated. Test deletion only with disposable data.

## Listening and speaking

In **Read → Photo**, use **Take photo** for the camera or **Choose from gallery** for an existing image. Review the photo and select the language printed on the page. **Read photo and ask** sends it for reading. Below the original, type in the outlined **Ask Yaad** field or tap **Speak** and edit the transcript before sending. Enter sends the question and Shift+Enter starts another line.

Tap **Listen** to hear the extracted text. On scanned pages choose **Text** to highlight a shorter passage. Long texts play in sections of up to 800 characters. Each Sarvam speech section, transcription or manual translation request counts against the daily usage cap.

Set **Profile → Preferred answer language** for Read and Learn anything, or leave it on **Match my question**. Use **Answer in** to change the language for the current conversation. Reopening the page restores the profile preference. The microphone and document languages are independent. For languages that use translation, Yaad asks 105B for a short English answer and uses Sarvam Translate. **Original answer** keeps the English response available. If translation fails or the answer exceeds 2,000 characters, use **Translate** on the original.

| Language group | How listening works |
|---|---|
| Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu | Sarvam Bulbul reads the text directly. Pause, resume, change speed or stop in the player. |
| Assamese, Bodo, Dogri, Kashmiri, Konkani, Maithili, Manipuri, Nepali, Sanskrit, Santali, Sindhi, Urdu | Yaad checks for a matching local device voice. If none is available, choose a target language and tap **Translate and play** for Sarvam translation and Bulbul playback. |

See [Sarvam’s language matrix](https://docs.sarvam.ai/api/getting-started/supported-languages). All 23 choices are available for document reading, microphone input and translation. Direct synthesis depends on the voice provider. The offline document fixtures cover English and Hindi only.

On HTTPS or localhost, select the spoken language or leave **Mic** on Auto. Choose **Speak** and allow microphone access. Stop within 27 seconds or let recording end automatically. The browser sends the recording to Yaad for Sarvam transcription. Edit the draft before sending or grading. Cancel discards the current recording. Yaad stores no audio. Sending a question saves the edited text in reading chat history.

## Adding to an existing notebook

In the reader, highlight a passage or part of an answer. Choose a notebook in **Save to**, adjust the headline if needed and select **Add to notebook**. The same destination picker is in the Sticky notes and Notebook forms. Choosing an existing destination adds a titled section to that notebook. It keeps the notebook’s current title, header, footer and original source link.

To copy a saved note, select **Add to notebook**, choose the destination and select **Add copy**. The source note remains available. If the notebook changed in another tab, review it before refreshing the list and selecting it again. Each notebook page holds up to 20,000 characters including headings.

## Verifying Notes

Save a sticky note and a notebook page, then reload each tab. Open a saved passage in Read, choose **Still don't get it**, check the draft against the source, and accept it. Reload Notes and confirm the new AI note and one review due in two days. Open a separate private session and confirm the first session’s notes stay private.

Notes load 20 at a time per tab. If a save times out, retry from the same editor without changing the text. The submission ID stays in memory until the save succeeds. If you reload or edit the text, check for a previous save before submitting again.

## Evaluation

A person scores each case without seeing what the models said. The report then compares the two.

```bash
npm run eval:label     # score cases one key at a time, saved as you go
npm run eval           # write eval/RESULTS.md
npm run eval:predict   # only after changing prompts or cases: adds missing model scores
```

- **Grading.** 80 answers to eight questions in English, Hindi and Hinglish, including attempts to trick the grader. 30 are for tuning and 50 for testing. Reports exact and within-one agreement, quadratic weighted kappa, a confusion matrix and the "Not sure" rate for Prism, against Sarvam 105B and a keyword baseline.
- **Stuck messages and connections.** 20 each, with precision and recall.
- **Chat.** 20 questions, some with no answer in the page. Does Prism agree with a person on whether the answer is supported?
- **Page photos** need the author's own pictures and typed text for a character error rate.

On the 50 held-out examples in the [grading evaluation](eval/RESULTS.md), Prism matched 62% of human grades exactly and 94% within one point. The keyword baseline matched 32% exactly. These are small-sample results.

The cases were drafted with AI help and are not real student work. Labels are only ever given by a person. `eval:predict` refuses to write them. See [release checks](eval/SMOKE.md) for observed behaviour, failures and remaining checks.

## Future Work

- Live partial transcripts while speaking, physical-device speech testing, phone sign-in and broader language evaluation.
- **Docs, spreadsheets, and chart extraction:** Beyond JPEG/PNG/PDF/arXiv.
- **Push/email reminders:** Currently reminders are in-app only (`Due today` list and badge).
