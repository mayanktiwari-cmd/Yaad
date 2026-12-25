# Yaad Progress (v2 plan)

## Done
- **Stage 0 — Official doc check (2026-12-25):** Verified Sarvam Document AI (`/doc-ai/v1`), Sarvam 105B (`/v2/chat/completions`), Sarvam Prism (`/v2/systemone`), and AWS Amplify Gen 3 limits/pricing/regions.
- **Stage 1 — Blank app + photo preview + deploy (2026-12-25):**
  - Minimal Next.js `16.5.3` + React `19` + TypeScript (`strict: true`) app with browser Canvas resize.
  - Deployed on AWS Amplify Gen 3 in **Mumbai (`ap-south-1`)** — live link: `<paste link>`.
  - Verified and committed `amplify.jsonc` and `@aws-amplifygen3/adapter-nextjs`.
- **Stage 2 (code complete, live test pending) — Harness + Document AI page reading (2026-12-25):**
  - Added `zod` for strict response validation.
  - Built [lib/sarvam/client.ts](lib/sarvam/client.ts), [lib/sarvam/doc-ai.ts](lib/sarvam/doc-ai.ts), [lib/sarvam/mocks/doc-ai.ts](lib/sarvam/mocks/doc-ai.ts), [lib/image-server.ts](lib/image-server.ts), `POST /api/pages/read`, `GET /api/pages/read/[jobId]`, [components/PhotoPicker.tsx](components/PhotoPicker.tsx), and [components/PageReader.tsx](components/PageReader.tsx).
- **Stage 3 — Database, themes, navigation, library (2026-12-25):**
  - Added `@aws-amplifygen3/backend-client-js` (official Amplify Gen 3 PostgreSQL Data API client) and `@aws-sdk/credential-providers` (ambient IAM `service_role` credentials via SigV4).
  - Added SQL migration [migrations/20261225110000_create_materials.sql](migrations/20261225110000_create_materials.sql) creating `public.materials` with RLS enabled and `anon`/`authenticated` revoked (server `service_role` only, filtered by `visitor_id`).
  - Added signed `httpOnly` random visitor ID cookie [lib/visitor.ts](lib/visitor.ts) (HMAC-SHA256 + `timingSafeEqual` using `VISITOR_SECRET`).
  - Added DB client [lib/db.ts](lib/db.ts), pure schema/title helpers [lib/materials.ts](lib/materials.ts), visitor-filtered queries [lib/materials-db.ts](lib/materials-db.ts), and routes `GET/POST /api/materials` and `GET /api/materials/[id]`.
  - Applied v2 **Day and Night** CSS variable tokens (`#FAF8F5`/`#16182E`, `#FFFFFF`/`#20233F`, `#1B1C32`/`#F2F1F7`, `#5C5E75`/`#A9ABC4`, `#C25A1E`/`#E07A3C`), 44px touch targets, visible focus rings, `65ch` reading width, and remembered theme toggle [components/ThemeToggle.tsx](components/ThemeToggle.tsx).
  - Added responsive navigation [components/AppShell.tsx](components/AppShell.tsx) (desktop top bar, mobile bottom bar) across `/`, `/library`, `/notes`, `/revise`, and `/profile` (clean Stage 3 placeholder states on the last three).
  - Added **Save to library** flow ([components/SaveMaterialBox.tsx](components/SaveMaterialBox.tsx)), saved page view ([components/SavedMaterialView.tsx](components/SavedMaterialView.tsx) at `/?id=<uuid>`), and [components/LibraryList.tsx](components/LibraryList.tsx) on `/library`.
  - Verified locally: `npm run lint` passed, `npm run typecheck` passed, `npm test` passed (`22/22`), `npm run build` passed.

## Key Doc Findings
- **Sarvam Document AI (`doc-ai/v1`)**: `POST /doc-ai/v1/job/parse`, `GET /doc-ai/v1/job/{job_id}/status`, `GET /doc-ai/v1/job/{job_id}/results`. Auth: `api-subscription-key`. Parse supports `.jpg`, `.jpeg`, `.png`, `.pdf` (max 20 pages, 100 MiB per API; app caps at 10 pages, 5 MB in Stage 7). ₹0.50/page (excl. GST).
- **Sarvam 105B (`sarvam-105b`)**: `POST /v2/chat/completions`, 128K context, ₹10/1M input, ₹25/1M output (excl. GST).
- **Sarvam Prism (`sarvam-prism`)**: `POST /v2/systemone`, 32K context, `noul` (yes/no), `choice`, and `score` questions, ₹4/1M input, ₹0 output (excl. GST).
- **AWS Amplify Gen 3 (`ap-south-1`)**: PostgreSQL 17 with SQL migrations in `migrations/*.sql`; `createClient(AMPLIFY_BACKEND_URL, { awsCredentialsProvider: fromNodeProviderChain() })` auto-detects localhost vs deployed SigV4 `service_role`. 60s SSR timeout, 6 MB SSR request limit, 1 MiB Data API `service_role` body limit. Basic ($0/mo) plan hard-pauses after 7 days idle.

## Pending (v2 stages)
- **Stage 2 & 3 live verification:** Set `SARVAM_API_KEY` and `VISITOR_SECRET` secrets on Amplify, deploy (applies `migrations/20261225110000_create_materials.sql`), test English & Hindi reading + Save to library + reload persistence + Day/Night toggle on phone.
- **Stage 4:** Side chat (passage selection, past-reading citations, mobile bottom sheet).
- **Stage 5:** AI notes (stuck button + Prism `noul` check, user-approved draft) + revision schedule (2, 3, 7, 14, 30 days) + Due today list/badge.
- **Stage 6:** Quiz (3 grounded questions + quote check) + Prism 0–3 grading + "Not sure" self-grade.
- **Stage 7:** PDF (max 10 pages, 5 MB) + arXiv ID-only paper import + paper summary (problem, method, results, limitations).
- **Stage 8:** "Connects to" (Prism `choice` over last 100 ideas + `"none"`, max 2 links, 105B reason, useful/not related) + Profile graphs (CSS/SVG, no AI calls).
- **Stage 9:** `eval/` + `eval/RESULTS.md`, daily/visitor usage caps, Delete my data, labelled sample demo with skip-ahead button.
- **Stage 10 (only if stable):** Search across text & notes, sticky notes, Markdown-style notebook.
- **Stage 11:** README (with Future work), demo video, final checks, submit.

## Known Bugs / Open Questions
- **Live DB & Document AI not yet verified end-to-end:** requires `SARVAM_API_KEY`, `VISITOR_SECRET`, and `aws amplifygen3 deploy` (or local Docker via `aws amplifygen3 local run`).
- **Transitive `npm audit` warning:** installing `@aws-amplifygen3/backend-client-js` / `@aws-sdk/credential-providers` reported `3 high severity vulnerabilities` (to review before final submission if relevant).
- **Live URL placeholder:** replace `<paste link>` once shared.
- **Local `MOCK_AI=true` note:** works in `npm run dev`; intentionally throws in `NODE_ENV=production`.
- **`AGENTS.md`** is untracked in git (say if you want it committed).
- Note: `eslint@9.39.5` printed a deprecation warning during install.
