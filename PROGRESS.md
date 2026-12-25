# Yaad Progress (v2 plan)

## Done
- **Stage 0 — Official doc check (2026-12-25):** Verified Sarvam Document AI (`/doc-ai/v1`), Sarvam 105B (`/v2/chat/completions`), Sarvam Prism (`/v2/systemone`), and AWS Amplify Gen 3 limits/pricing/regions.
- **Stage 1 — Blank app + photo preview + deploy (2026-12-25):**
  - Minimal Next.js `16.5.3` + React `19` + TypeScript (`strict: true`) app with browser Canvas resize.
  - Deployed on AWS Amplify Gen 3 in **Mumbai (`ap-south-1`)** — live link: `<paste link>`.
  - Verified and committed `amplify.jsonc` and `@aws-amplifygen3/adapter-nextjs`.
- **Stage 2 (code complete, live test pending) — Harness + Document AI page reading (2026-12-25):**
  - Added `zod` for strict response validation.
  - Built [lib/sarvam/client.ts](lib/sarvam/client.ts) (timeout, max 2 retries on network/429/5xx, 1 retry on invalid JSON/schema, metadata-only logs, `MOCK_AI` blocked in production).
  - Built [lib/sarvam/doc-ai.ts](lib/sarvam/doc-ai.ts) (`sarvam-vision-v1`, `en-IN`/`hi-IN`, unreadable check `< 20` non-whitespace chars) + dev mock [lib/sarvam/mocks/doc-ai.ts](lib/sarvam/mocks/doc-ai.ts).
  - Built [lib/image-server.ts](lib/image-server.ts) (JPEG/PNG magic-byte check, 5 MB limit under Amplify's 6 MB SSR limit).
  - Added `POST /api/pages/read` and `GET /api/pages/read/[jobId]` plus [components/PhotoPicker.tsx](components/PhotoPicker.tsx) and [components/PageReader.tsx](components/PageReader.tsx) (2s polling, 60s timeout, plain-text display).
  - Verified locally: `lint`, `typecheck`, `test` (`16/16`), and `build` all pass. Pushed to `main` (`305e904`).
- **Updated plan to v2 (2026-12-25):** Synced [AGENTS.md](file:///Users/mayanktiwari/sarvam/AGENTS.md) and this file to the v2 build instructions.

## Key Doc Findings
- **Sarvam Document AI (`doc-ai/v1`)**: `POST /doc-ai/v1/job/parse`, `GET /doc-ai/v1/job/{job_id}/status`, `GET /doc-ai/v1/job/{job_id}/results`. Auth: `api-subscription-key`. Parse supports `.jpg`, `.jpeg`, `.png`, `.pdf` (max 20 pages, 100 MiB per API; app caps at 10 pages, 5 MB for Stage 7). ₹0.50/page (excl. GST).
- **Sarvam 105B (`sarvam-105b`)**: `POST /v2/chat/completions`, 128K context, ₹10/1M input, ₹25/1M output (excl. GST).
- **Sarvam Prism (`sarvam-prism`)**: `POST /v2/systemone`, 32K context, `noul` (yes/no), `choice`, and `score` questions, ₹4/1M input, ₹0 output (excl. GST).
- **AWS Amplify Gen 3 (`ap-south-1`)**: Next.js `16.5.3`, 60s SSR timeout, 6 MB SSR request limit, PostgreSQL 17 Data API (`service_role` via SigV4, 1 MiB body limit). Basic ($0/mo) plan hard-pauses after 7 days idle.
- **Amplify secrets CLI**: `aws amplifygen3 var set SARVAM_API_KEY --secret --env preview` (and `--env production`).

## Pending (v2 stages)
- **Stage 2 (finish):** Set `SARVAM_API_KEY` on Amplify, deploy, test **English and Hindi** book page photos on the live link, share live URL.
- **Stage 3:** Database (Amplify PostgreSQL + signed httpOnly visitor cookie), Day/Night theme tokens + toggle, navigation (`/`, `/library`, `/notes`, `/revise`, `/profile`), library persistence.
- **Stage 4:** Side chat (passage selection, past-reading citations, mobile bottom sheet).
- **Stage 5:** AI notes (stuck button + Prism `noul` check, user-approved draft) + revision schedule (2, 3, 7, 14, 30 days) + in-app Due today list/badge.
- **Stage 6:** Quiz (3 grounded questions + quote check) + Prism 0–3 grading + "Not sure" self-grade.
- **Stage 7:** PDF (max 10 pages, 5 MB) + arXiv ID-only paper import + paper summary (problem, method, results, limitations).
- **Stage 8:** "Connects to" (Prism `choice` over last 100 ideas + `"none"`, max 2 links, 105B reason, useful/not related feedback) + Profile graphs (CSS/SVG, no AI calls).
- **Stage 9:** `eval/` + `eval/RESULTS.md`, daily/visitor usage caps, Delete my data, labelled sample demo with skip-ahead button.
- **Stage 10 (only if stable):** Search across text & notes, sticky notes, Markdown-style notebook.
- **Stage 11:** README (with Future work), demo video, final checks, submit.

## Known Bugs / Open Questions
- **Live Document AI schema not yet exercised with a real API key:** verify `parseResultsSchema` on the first live English & Hindi photo after adding `SARVAM_API_KEY` on Amplify.
- **Live URL placeholder:** replace `<paste link>` once you share the URL.
- **Local `MOCK_AI=true` note:** works in `npm run dev`; intentionally throws in `NODE_ENV=production`.
- **Docker/AWS CLI sandbox note:** AWS CLI and Docker run outside this agent's sandbox; user runs all `aws` commands.
- **`AGENTS.md`** is untracked in git (say if you want it committed).
- Note: `eslint@9.39.5` printed a deprecation warning during install (0 vulnerabilities).
