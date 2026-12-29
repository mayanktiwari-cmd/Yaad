# Architecture and performance

[Back to Yaad](../README.md) · [Release checks](../eval/SMOKE.md)

## Request flow

```mermaid
flowchart LR
    Browser --> PDF[Local PDF reader]
    Browser --> Routes[Next.js routes]
    Routes --> Session[Check account or signed guest]
    Session --> DB[(Owner-scoped PostgreSQL)]
    Session --> Files[Optional private S3]
    Session --> Budget[Reserve usage]
    Budget --> Speech[Saaras, Bulbul and Dictate]
    Budget --> Address[One-time call address]
    Address --> Browser
    Browser -->|Live call| Voice[Sarvam Voice Agent]
    Budget --> Tutor[105B and Prism]
    Budget --> Text[Document AI and translation]
    Budget --> Search[Tavily for web questions]
```

The Next.js server verifies an Amplify session or a signed guest cookie before reading private data. PostgreSQL stores text and study state with a workspace owner. Browser roles cannot directly access the new tables. The app checks ownership again for private S3 objects and temporary scan handles. See [account isolation testing](../ACCOUNTS.md#isolation-check).

- **Reading position.** The reader saves during scrolling and on navigation, page hide and tab visibility changes. Older updates cannot replace newer ones. The last network request is best effort if the browser or device shuts down abruptly.
- **Checked answers.** After an answer is written, Prism compares it with the text the tutor was given. Answers that go further are labelled, and so are answers it could not check. Readers can verify the result against the source.
- **Evidence.** Original sentences supply the teach-back rubric. Short readings use up to five substantial sentences directly. Longer readings sample up to five ideas from the first 12,000 characters. For quizzes and AI notes the model picks a numbered line and the server copies its text, so a quote cannot be reworded. Each quiz question also stores one to three key points, and Prism checks them separately to name the one that was missed. Translation never changes grading inputs.
- Sarvam 105B answers questions in Learn Anything and Read using general knowledge and the supplied reading context. It can format steps, lists and comparisons. The answer is independent of web results, so it can still be wrong or out of date.
- Tavily Basic receives only the typed or voice-confirmed question (3–300 characters). In Read, **Include web facts** defaults off. Checking it applies to one successful question. Learn Anything saves only the last completed standalone lesson per workspace, with a clear button. The four reading shortcuts skip search. Learn Anything and the separate related-question form always request search.
- Yaad looks for a short sentence matching a highlighted term and the question subject. Otherwise a separate 105B call can select up to two sentences by number. **From the web** shows the original quotes and HTTPS links. Check the links for context. The match does not verify the whole answer. Search failure, irrelevant results and the monthly cap leave the main answer intact. Saved reading chats retain the displayed facts with the message.
- **Limits.** Database transactions reserve 60 study actions per workspace and 600 per deployment per UTC day. A study action may involve multiple model calls. Search also has a ceiling of 1,000 reservations per deployment per UTC calendar month. Provider use outside this deployment is separate. Failed requests can consume a reservation.
- **Failure handling.** The server client handles model requests with timeouts, bounded retries, validation and metadata-only logging. For live calls, the server exchanges the workspace key for a single-use address. The browser then connects directly to Sarvam. The UI renders formatted text without raw HTML. Notes use idempotent saves and version checks. Yaad does not persist call audio.
- **Private originals.** Without S3 the last uploaded original is temporary in the current tab. Its extracted text persists. With S3, the server checks the owner before returning the file. Older text-only readings and arXiv imports do not have original files.

## Automatic connections

Open a newly saved scan, PDF or imported paper. **Connects to** checks for related ideas while you read. Open the previous reading to revisit it, or choose **Not related** to remove that connection from the Home map. Older readings retain a manual **Find connections** action.

The database claims one automatic attempt per new non-demo reading. With no earlier candidates it uses no model credits. Otherwise it reserves one study action. It samples up to 100 prior ideas and reading openings in the same workspace, finds an overlapping passage anywhere in the new document and asks Prism to select a match or none. A score of at least 0.45 triggers a short 105B explanation. The database checks ownership and both exact excerpts again before saving. The explanation is model-generated. If the request fails, the original reading stays available and the reader can retry manually.

## Measurements from 28 December

These small tests used invented text. The model rows compare two builds on the same prompts. See the [test conditions and failures](../eval/SMOKE.md).

| What a student notices | Earlier build | Updated build |
|---|---|---|
| First words of an answer, short reading | 1.2 s median, whole answer at once | **0.4 s** median |
| First words of an answer, 15,000-character reading | 1.4 s median, whole answer at once | **0.5 s** median |
| First words on the deployed site, five short questions | 0.94 s median, 3.2 s slowest | **0.58 s** median, 1.2 s slowest |
| Study questions that ended in an error | 6 of 18 | **0 of 18** |
| Quizzes with three questions and real quotes | 0 of 6 | **24 of 24** |
| AI notes with a quote from the page | 14 of 18 | **24 of 24** |
| Silence between sections when listening | about 2 s, the time to generate one | **0.02 s** |

The deployed row is the full trip through the public site, measured with `node eval/latency.mjs <deployment-url>`. The other rows are from a server to Sarvam and back.

- **Streaming.** Sarvam's stream passes through the server to the page piece by piece. **Stop** frees the page at once and removes the unfinished turn from the chat. Amplify does not tell the server that a browser has left, so the model still finishes that answer in the background. On the deployed site one answer arrived in 146 pieces.
- **Prompt cache.** The provider controls cache reuse. Yaad puts the rules and the reading first and the question last. Follow-up questions reused about 85 to 99% of their input tokens, including new questions about a long document. The streaming client reports `cachedTokens` and `firstTokenMs`.
- **Plain text over JSON.** In JSON mode 105B sometimes padded a reply with blank lines until it hit the limit. Chat, quizzes and AI notes now ask for plain text that the server parses and checks. Quiz writing went from 15 of 24 good replies to 24 of 24, and the slowest from 6.1 to 1.9 seconds.
- **Reasoning settings.** `reasoning_effort: null` still spent 600 to 700 tokens on hidden reasoning in our tests. The tests used `"none"` to reduce latency.
- **Database.** Every query is limited to its owner, and lists use indexes that start with the owner. Notes load by cursor. Related readings are matched inside PostgreSQL and return at most three short excerpts. Chat runs its four reads together.
- **Many users.** The server keeps no session in memory, so any copy can answer any request. Daily caps are reserved in one database transaction, so simultaneous requests cannot overspend. On one development machine with 15 ms added to each database call, 100 guests made 500 reads at once with no failures and a 598 ms p95. Twelve answers streamed at once with real models, also with no failures. These results describe the local test environment.
- **When something fails.** Search, translation, personalisation and the Prism check can each fail without losing the answer. The page says what is missing.

## Evaluation

Run these commands from the project root. The report uses existing scores and human labels. Labelling is a separate manual step, and prediction uses API credits.

```bash
npm run eval  # regenerate eval/RESULTS.md from the checked-in cases
```

- **Grading.** 80 answers to eight questions in English, Hindi and Hinglish, including attempts to trick the grader. 30 are for tuning and 50 for testing. Reports exact and within-one agreement, quadratic weighted kappa, a confusion matrix and the "Not sure" rate for Prism, against Sarvam 105B and a keyword baseline.
- **Stuck messages and connections.** Each set has 20 cases awaiting human labels.
- **Chat.** 20 questions await human labels for whether the reading supports the answer.
- **Page photos** require source pictures and transcriptions to measure character error rate.

On the 50 held-out examples in the [grading evaluation](../eval/RESULTS.md), Prism matched 62% of human grades exactly and 94% within one point. The keyword baseline matched 32% exactly. These are small-sample results.

The cases were drafted with AI help and are not real student work. Labels are only ever given by a person. `eval:predict` refuses to write them. See [release checks](../eval/SMOKE.md) for observed behaviour, failures and remaining checks.

See the [evaluation data guide](../eval/data/README.md) for labelling and prediction.
