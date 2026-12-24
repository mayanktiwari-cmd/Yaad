# Yaad Progress

## Done
- **Stage 0 — Official doc check (2026-12-25):** Verified Sarvam Document AI (`/doc-ai/v1`), Sarvam 105B (`/v2/chat/completions`), Sarvam Prism (`/v2/systemone`), Saaras v4 (optional Stage 8), and AWS Amplify Gen 3 limits/pricing/regions.
- **Stage 1 — Blank app + photo preview (2026-12-25):**
  - Scaffolded minimal Next.js `16.5.3` + React `19` + TypeScript (`strict: true`) app with zero extra runtime dependencies.
  - Added mobile-first `PhotoPicker` (`components/PhotoPicker.tsx`) that accepts JPEG/PNG only, resizes in the browser via Canvas (max side 1600 px, JPEG quality 0.85), shows original vs resized dimensions and byte size, revokes temporary object URLs, and never uploads or stores the photo.
  - Added pure image helpers (`lib/image.ts`) and unit tests (`tests/image.test.ts`, Node built-in `node:test`).
  - Added `.gitignore` and `.env.example` (no secrets committed).
  - Verified locally: `npm run lint` passed, `npm run typecheck` passed, `npm test` passed (6/6), `npm run build` passed.
- User confirmed: AWS CLI is signed in, `aws amplifygen3` works, region is `ap-south-1`.

## Key Doc Findings (Stage 0)
- **Sarvam Document AI (`doc-ai/v1`, supersedes `doc-digitization/job/v1`)**
  - Submit: `POST /doc-ai/v1/job/parse` (multipart: `file`, `language` BCP-47 like `en-IN`/`hi-IN`, `output_format`: `html` | `md` | `json`).
  - Poll: `GET /doc-ai/v1/job/{job_id}/status` (`pending`/`running` -> `completed` | `partially_completed` | `failed` | `rejected`).
  - Results: `GET /doc-ai/v1/job/{job_id}/results` (or `download-url` for a ZIP; returns `409` if called before terminal status).
  - Supports `.jpg`, `.jpeg`, `.png` (up to 100 MiB, 20 pages/request for Parse). Price: ₹0.50/page (excl. GST).
  - Official Node/TS SDK: `sarvamai` (`doc_ai` uses `snake_case` args). Exact `/results` JSON shape still to verify in Stage 2.
- **Sarvam 105B (`sarvam-105b`)**
  - Endpoint: `POST /v2/chat/completions` (recommended over legacy `/v1/chat/completions`), OpenAI-compatible, `api-subscription-key` header.
  - 128K context; supports `response_format: { "type": "json_object" }` or `json_schema`.
  - Price: ₹10/1M input, ₹0.25/1M cached input, ₹25/1M output (excl. GST).
- **Sarvam Prism (`sarvam-prism`)**
  - Endpoint: `POST https://api.sarvam.ai/v2/systemone` (sync JSON, 60s timeout, text/JSON only).
  - `score` question takes `instructions` and `criteria` (2–10 ordered levels; unknown keys return `422`).
  - Response: `answers.<name>.{ type, score, confidence, legend, probabilities }`; `usage.output_tokens` is always `0`.
  - Price: ₹4/1M input, ₹0 output (excl. GST).
- **AWS Amplify Gen 3**
  - Next.js: **15.5.15+ required**, **16.2+ recommended** (app uses `16.5.3`).
  - SSR compute: **60s max timeout**, **6 MB max request payload**, 2,048 MB memory, 512 MB package. Middleware timeout: 10s.
  - PostgreSQL 17 Data API (`service_role` via SigV4): 120s timeout, **1 MiB** request body limit (`413`).
  - Basic ($0/mo) plan hard-pauses after 7 days of inactivity (resume with `aws amplifygen3 backend resume --app <my-app>`).

## Pending
- Stage 1 deploy: User to initialize git, run `aws amplifygen3 create --name yaad --region ap-south-1` and `aws amplifygen3 deploy` (or link GitHub repo), verify live link on phone.
- Stage 2: LLM harness (`lib/sarvam/`) + async Document AI page reading.
- Stage 3: Sarvam 105B question generation + quote check + PostgreSQL tables.
- Stage 4: Sarvam Prism grading + "Not sure" threshold.
- Stage 5: Review scheduler + My books screen.
- Stage 6: Usage caps, error handling, `eval/` + `eval/RESULTS.md`.
- Stage 7: UI polish, sample page, judge demo button, README.
- Stage 8 (optional): Saaras voice answers.
- Stage 9: Demo video, final checks, submit.

## Known Bugs / Blockers / Open Questions
- **No `AGENTS.md` found** in `/Users/mayanktiwari/sarvam`; Stage 1 followed the build instructions from chat.
- **Deploy not yet verified live** on phone (waiting on user to run the `aws amplifygen3` commands).
- **Live limits to verify once deployed:** SSR timeout, upload size limit, and Next.js `16.5.3` build compatibility on Amplify Gen 3 (`ap-south-1`).
- **Basic ($0) plan note:** Pauses after 7 days idle (keep active or resume via CLI before judging).
- **Exact `/doc-ai/v1/job/{job_id}/results` schema** still to confirm in Stage 2.
- **Section 10 inputs** remain blank (using defaults: students, English + Hindi).
- Note: `npm install` flagged `eslint@9.39.5` as deprecated (still works cleanly; 0 vulnerabilities). No need to bump unless needed.
