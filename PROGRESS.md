# Yaad Progress

## Done
- **Stage 0 — Official doc check (2026-12-25):** Verified Sarvam Document AI (`/doc-ai/v1`), Sarvam 105B (`/v2/chat/completions`), Sarvam Prism (`/v2/systemone`), Saaras v4 (optional Stage 8), and AWS Amplify Gen 3 limits/pricing/regions.
- **Stage 1 — Blank app + photo preview + deploy (2026-12-25):**
  - Scaffolded minimal Next.js `16.5.3` + React `19` + TypeScript (`strict: true`) app.
  - Deployed on AWS Amplify Gen 3 in **Mumbai (`ap-south-1`)** — live link: `<paste link>`.
  - Checked `amplify.jsonc`: safe to commit (app name `yaad`, empty `env` maps, install/build/output config — no secrets or account IDs). Committed along with `@aws-amplifygen3/adapter-nextjs`.
- **Stage 2 — LLM harness + Document AI page reading (2026-12-25):**
  - Added dependency `zod` (required by `AGENTS.md` section 5 for validating every model response).
  - Built shared harness [lib/sarvam/client.ts](lib/sarvam/client.ts): timeout (`20s`), max 2 retries with backoff only on network/timeout/429/5xx, single retry on invalid JSON/schema then honest error, structured metadata logging (model, latency, status, token counts — never keys/text/answers), and `MOCK_AI=true` guard (throws in production).
  - Built Document AI module [lib/sarvam/doc-ai.ts](lib/sarvam/doc-ai.ts) (`sarvam-vision-v1`, `/doc-ai/v1/job/parse`, `/status`, `/results`, English `en-IN` and Hindi `hi-IN`, unreadable/empty check `< 20` non-whitespace chars) plus dev-only mocks [lib/sarvam/mocks/doc-ai.ts](lib/sarvam/mocks/doc-ai.ts).
  - Built server upload validation [lib/image-server.ts](lib/image-server.ts): checks JPEG/PNG magic bytes and 5 MB max size (under Amplify Gen 3's 6 MB SSR limit).
  - Added dynamic server routes: `POST /api/pages/read` (starts job, returns `jobId`, never stores image) and `GET /api/pages/read/[jobId]` (polls status, fetches results, returns plain text or honest status/error).
  - Split UI cleanly into [components/PhotoPicker.tsx](components/PhotoPicker.tsx) and [components/PageReader.tsx](components/PageReader.tsx): language selector, **Read page text** button, 2s polling with 60s limit, plain-text `<pre>` output.
  - Verified locally: `npm run lint` passed, `npm run typecheck` passed, `npm test` passed (`16/16`), `npm run build` passed.

## Key Doc Findings
- **Sarvam Document AI (`doc-ai/v1`)**: `POST /doc-ai/v1/job/parse`, `GET /doc-ai/v1/job/{job_id}/status`, `GET /doc-ai/v1/job/{job_id}/results` (or `download-url` ZIP). Auth header: `api-subscription-key`. Parse supports `.jpg`/`.jpeg`/`.png`, ₹0.50/page (excl. GST).
- **Sarvam 105B (`sarvam-105b`)**: `POST /v2/chat/completions`, 128K context, ₹10/1M input, ₹25/1M output (excl. GST).
- **Sarvam Prism (`sarvam-prism`)**: `POST /v2/systemone`, 32K context, `score` uses `instructions` + `criteria` (2–10 levels), ₹4/1M input, ₹0 output (excl. GST).
- **AWS Amplify Gen 3 (`ap-south-1`)**: Next.js `16.5.3`, 60s SSR timeout, 6 MB SSR request body limit, PostgreSQL 17 Data API (1 MiB `service_role` body limit). Basic ($0/mo) plan hard-pauses after 7 days idle.
- **Amplify secrets CLI**: `aws amplifygen3 var set SARVAM_API_KEY --secret --env preview` (and `--env production`) prompts securely without echoing or saving the key in shell history.

## Pending
- Add `SARVAM_API_KEY` as a secret in Amplify (`preview` / `production`), redeploy, and test real English and Hindi book page photos live.
- Fill in the live URL above (`<paste link>`).
- Stage 3: Sarvam 105B question generation + quote check + PostgreSQL tables.
- Stage 4: Sarvam Prism grading + "Not sure" threshold.
- Stage 5: Review scheduler + My books screen.
- Stage 6: Usage caps, error handling, `eval/` + `eval/RESULTS.md`.
- Stage 7: UI polish, sample page, judge demo button, README.
- Stage 8 (optional): Saaras voice answers.
- Stage 9: Demo video, final checks, submit.

## Known Bugs / Open Questions
- **Live Document AI schema not yet exercised with a real API key:** `parseResultsSchema` follows the documented `documents[].pages[].blocks[]` shape; verify on the first live English & Hindi photo after setting `SARVAM_API_KEY` on Amplify (adjust parser only if the live response differs).
- **Live URL placeholder:** Replace `<paste link>` once you share the URL.
- **Local `MOCK_AI=true` note:** Works in `npm run dev` (`NODE_ENV=development`); intentionally throws in `NODE_ENV=production` so mock data can never leak onto the live site.
- **Section 10 inputs** remain blank (using defaults: students, English + Hindi).
- **`AGENTS.md`** is currently untracked in git (left as-is unless you want it committed).
- Note: `npm install` previously flagged `eslint@9.39.5` as deprecated (0 vulnerabilities).
