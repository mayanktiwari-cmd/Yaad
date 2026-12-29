# Yaad

**Sarvam Year-End Hackathon 2026 · Resolution 01 · Read More Books**

**[Watch the demo video](https://drive.google.com/file/d/1d5A8xwzflhT9pDWwq31wUcoam4XevFNh/view)** · [Open Yaad](https://preview-4vg2--yaad.amplify.app) · [Try a PDF](https://preview-4vg2--yaad.amplify.app/read?mode=book) · [Run locally](#run-locally) · [Evaluation](eval/RESULTS.md)

A paragraph can feel familiar until you close the book and try to explain it. Yaad helps readers practise that moment in their own language. Explain a passage aloud, compare what you remembered with sentences from the book, and try the same ideas again tomorrow.

## Try it without an account

Choose **Try demo** on the home page. It opens an original reading about memory in a private guest workspace. You can type every answer, so a microphone is optional.

1. **Read.** Ask “Why does testing myself feel harder than rereading?” Choose a language under **Answer in**, or select a passage to ask about just that part.
2. **Teach it back.** Choose **Start practice** and hide the reading. Explain active recall in your own words. Use **Speak** to review an editable transcript or **Start call** for a live conversation when available.
3. **Check what you missed.** Choose **Check explanation**. Expand an idea to see its source sentence. Add a detail in the follow-up round.
4. **Return tomorrow.** With scheduling enabled, the 24-hour challenge checks the same ideas again. Missed ideas also enter spaced revision.

**Want to see a review immediately?** Open **Revise → Skip ahead 3 days (Demo)**. This makes the sample note due while preserving the challenge timer. Try recalling it before revealing the answer.

![Yaad’s guest reader with the sample passage and an example question ready to send](docs/images/reader.png)

## Bring your own book

Choose **Book or PDF** to open an unlocked PDF on your device. Yaad checks the size and page count locally.

| File | Reading experience | What gets sent for study |
|---|---|---|
| Up to 5 MB and 10 pages | Continuous scrolling | **Read PDF text** sends the PDF for extraction. You can also study a single page. |
| Above either limit | Pages load on demand. Reopen the file in the same browser and workspace to resume. | **Study this page** saves the page title and text. **Scan** sends one page image for extraction. |

Readers can also photograph a page, import an arXiv paper, save highlights to notebooks and discover connections to earlier readings. The [reading guide](docs/reading.md) covers language choices, listening, flashcards and review intervals.

## How Yaad uses Sarvam

| Product | What it does | Implementation |
|---|---|---|
| Document AI | Extracts text from photos, scans and short PDFs. | [Page extraction](lib/sarvam/doc-ai.ts) |
| Sarvam 105B | Streams explanations and writes follow-up questions about missed concepts. | [Streaming](lib/sarvam/stream.ts) · [Teaching](lib/sarvam/teach.ts) |
| Sarvam Prism | Checks coverage idea by idea, grades recall and identifies related passages. | [Teaching](lib/sarvam/teach.ts) · [Grading](lib/sarvam/grade.ts) · [Connections](lib/sarvam/prism.ts) |
| Saaras v4 | Transcribes spoken questions and explanations for editing before submission. | [Speech](lib/sarvam/speech.ts) |
| Bulbul v4 Flash | Reads passages, answers, notes and follow-ups on tap. | [Speech](lib/sarvam/speech.ts) |
| Mayura / Sarvam Translate | Shows translations alongside the original. Grading uses the source text. | [Translation](lib/sarvam/translate.ts) |
| Dictate | Cleans up spoken notes and suggests a title. | [Note dictation](lib/sarvam/dictate.ts) |
| Voice Agents | Conducts a live oral review using the reading and its key ideas. The learner can edit their transcript before grading. | [Call setup](lib/sarvam/voice-agent.ts) · [Live tutor](components/LiveTutor.tsx) |

Voice input and translation offer 22 Indian languages plus English. Bulbul reads 10 Indian languages plus English directly. Other languages use a matching device voice where available or offer translation before playback.

## Run locally

Use Node.js 22, npm, a running Docker engine and an AWS CLI installation with Amplify Gen 3 and configured credentials. The checkout includes the Amplify configuration, database migrations and pinned browser SDK.

```sh
git clone https://github.com/mayanktiwari-cmd/Yaad.git
cd Yaad
npm ci
cp -n .env.example .env.local
```

In the private `.env.local` file, set `SARVAM_API_KEY` to your Sarvam key and `VISITOR_SECRET` to a unique random value of at least 16 characters. You can generate the latter with `openssl rand -hex 32`. Real model requests consume provider credits.

Start the local backend, apply pending migrations and launch Next.js with one command. Open the app URL printed by the CLI. [Amplify local run reference](https://docs.aws.amazon.com/cli/latest/reference/amplifygen3/local/run.html)

```sh
aws amplifygen3 local run
```

Amplify supplies the backend URL and publishable key. Choose **Try demo** to check that the sample reading loads. If the database fails to start, check Docker and the first migration error in the terminal.

| Optional feature | Configuration |
|---|---|
| Live oral review | Set the four `SARVAM_AGENT_*` values for one committed agent. [Voice Agent setup](VOICE_AGENT.md) |
| Web facts | Set `TAVILY_API_KEY`. In the reader, **Include web facts** sends the confirmed question to Tavily. |
| Google and email sign-in | Follow the [account guide](ACCOUNTS.md). Guest access works independently. |
| Private originals and hosting | Follow the [deployment guide](docs/deployment.md). Without S3, the uploaded original is temporary and extracted text persists. |

## Test and evaluate

After `npm ci`, run the unit tests and production checks without live model credentials.

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

Run `npm run eval` to reproduce the [evaluation report](eval/RESULTS.md) from checked-in scores. The grading set uses AI-assisted examples labelled by a person. On 50 held-out answers, Prism matched the human grade exactly **62%** of the time and came within one point **94%** of the time on a 0–3 scale. The keyword baseline matched exactly 32% of the time.

Five deployed questions had a median time to first words of **577 ms**. A 240-page test PDF requested **2.14 MB of 15.52 MB** when opened. Both measurements depend on the sample and environment. [Release checks and limitations](eval/SMOKE.md)

## Repository map

| Path | Responsibility |
|---|---|
| [app/](app) · [app/api/](app/api) | Next.js pages, server routes and request handling |
| [components/](components) | PDF reader, chat, speech controls, notebooks and revision |
| [lib/](lib) · [lib/sarvam/](lib/sarvam) · [lib/prompts/](lib/prompts) | Study logic, ownership checks, provider clients and prompts |
| [migrations/](migrations) | PostgreSQL schema, workspace isolation, scheduling, usage limits and indexes |
| [tests/](tests) · [eval/](eval) | Unit, SQL and account isolation checks, labelled cases and measurements |
| [scripts/](scripts) · [vendor/](vendor) | Deployment checks and the pinned Sarvam browser distribution with its licence |

[Architecture and performance](docs/architecture.md) · [Reading guide](docs/reading.md) · [Deployment](docs/deployment.md) · [Development history](PROGRESS.md)
