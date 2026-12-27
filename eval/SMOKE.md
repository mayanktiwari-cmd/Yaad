# Release checks, 27 December 2026

These observations use invented study material and disposable workspaces. The human-labelled evaluation remains in [RESULTS.md](RESULTS.md). No accuracy, retention or production-capacity claim follows from these checks.

| Environment | Check | Observed result |
|---|---|---|
| Existing Amplify preview | Ask what a sample slide teaches | A saved reply returned with HTTP 201 |
| Existing Amplify preview | Synthetic voice round trip | Bulbul and Saaras returned HTTP 200 |
| Existing Amplify preview | Save sticky and notebook notes, draft through Still don't get it, verify the quote, accept and reload | All three kinds listed. Test workspace removed |
| Local production build with real Sarvam | Teach back a generated explanation of active recall | Saaras produced an editable transcript. Prism marked one of four ideas covered. Three missed ideas appeared in Notes. 105B asked why effortful retrieval helps. Bulbul played the follow-up |
| Local Chrome with private storage fixture | Reopen a long reading and a two-page PDF | Paragraph 15 reopened at 670 px. PDF page 2 reopened at 225 px |
| Local PostgreSQL and real auth SDK with test identity service | Read, edit, append or save someone else's position | Denied. The owner's text stayed unchanged |
| Local app with simulated OCR | Poll an upload as its owner and as a second visitor | 200 and 404 respectively |
| Disposable PostgreSQL | 70 usage reservations for one new owner with 12 workers | 60 accepted, 10 refused |
| Disposable PostgreSQL | Two reservations with 999 monthly searches already used | First accepted, second rejected, transaction rolled back |
| Local Next production server, one guest, one sample note | 100 GET requests to /api/notes in ten batches of ten | All succeeded. Median 12 ms, p95 53 ms, maximum 75 ms. Loopback, local PostgREST and no external auth latency |

## Failures observed and changes made

- The model sometimes replied with ellipses or echoed the prompt. Chat now rejects both and makes one bounded retry. In the walkthrough the second attempt returned the lesson.
- The first idea selection undercounted a three-step explanation. A later attempt hit the output limit. Short substantial passages now use each distinct sentence directly. For other texts, generated titles refer to numbered lines in the original.
- Mayura returned intermittent HTTP 500 errors. Each of the six targets eventually produced a translation. Language quality has no human score yet.
- One live Tavily Basic request returned five links of mixed quality. The first lesson contained only placeholders. Validation now discards those answers and preserves the actual excerpts. The revised prompt returned two substantive explanations against fixed test excerpts with real 105B. End-to-end validation of the revised prompt on fresh web results remains open.

## Outstanding checks

Deploy the release, then repeat the full flow with a real account and a physical microphone. Verify Google redirects, email delivery, private S3 access, mobile Safari, search relevance, and the eight applied migrations. Run the human-labelled evaluation before reporting quality scores. See [the data format](data/README.md).
