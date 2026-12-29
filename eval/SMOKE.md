# Release checks · 28–29 December 2026

[Latest submission check](#submission-check-on-29-december) · [Grading and latency](RESULTS.md)

These notes follow successive builds in chronological order. Each result describes the release under test at that time.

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
- A question about carbon formation reproduced the empty lesson on a live search. Mixing search results with the answer led to inconsistent interpretations. The direct 105B call now runs independently. With recorded Tavily results, the real model named triple-alpha but also made an inaccurate claim about the stellar stage. The separate fact selector returned nothing. After the final edits, an offline replay matched the highlighted term and question subject to the original 105-character sentence. A match only establishes that the words occur in the retrieved result.
- Chrome with simulated providers exercised Learn Anything, reading chat and related questions at phone and desktop widths. The app kept the answer on search failure, displayed tables within a scrollable region, persisted quotes and links after reload, and denied a second visitor access. The opt-out and reading shortcuts skipped web lookup.

## Language and chat checks

All four quick actions recovered in Chrome after simulated first-call token cutoffs. One immediate double click saved one question and one answer. The isolated database accepted all 23 REST codes and rejected an unknown code. Tests exercised every language choice with simulated responses and checked that Bulbul receives only its 11 codes.

Eight live Sarvam calls used invented material. 105B returned Hindi text. Mayura translated a sentence into Malayalam. Bulbul generated Malayalam and Odia audio in memory and Saaras returned text in the corresponding scripts with explicit and automatic selection respectively. 105B plus Sarvam Translate returned an Urdu answer. No linguistic accuracy score follows from the script checks.

Chrome tests used a simulated microphone, local voice and provider responses. They covered an editable transcript, original and translated answers, a saved Marathi document, a saved Urdu reply after reload and an explicit translation for playback when no device voice matched. Checked 320, 390 and 1280 px viewport widths.

## Submission candidate

- Existing Amplify preview before these migrations. Six concurrent fresh guest reads returned empty uncached results. The slowest took 5.78 seconds. A disposable page passed OCR, chat, speech synthesis and transcription, and a teach-back check with one covered and one missed idea. A second guest received 404 for reading and changing the page. Cleanup left zero readings.
- Local production build with PostgreSQL and simulated model responses. Chrome checked comparison, subject filtering, opening an unlinked notebook from search, two teach-back rounds and the Home recap. Notes, tutor and Home fit 320, 390 and 1280 pixel widths. A second run with dark colour preference completed all three rounds. Another guest could neither move the note nor compare the private reading (both 404), and search returned zero matches. The walkthrough also exercised keyboard access to note tools, print view and flashcard save and reveal. Fixture scores test presentation only.
- Both disposable SQL tests passed. Run `psql -X -v ON_ERROR_STOP=1 -f tests/sql/workspace.sql` on a migrated test database to verify isolation and literal search alongside the notes test.

## Memory challenge

Local Chrome, simulated Prism and a disposable database with an adjusted deadline. Early and repeat attempts returned 409. A comparison of 1/2 to 2/2 persisted after reload. The due badge cleared and the original review remained. SQL checks cover opt-out, exact 24-hour scheduling, owner isolation, deletion, one-time completion and preserving an existing review date. No real-day learning outcome was measured.

## Streaming, Dictate and live tutor

All of these used invented text and generated speech. Model calls were real unless noted.

- **Failure found in the previous release.** Six study prompts asked three times each. The previous code ended 6 of 18 with "The reply was cut short". Its JSON answer ran past the token limit, then the plain-text retry spent its budget on hidden thinking. The new code ended 0 of 18 in an error.
- **Time to first words.** Six prompts per reading length, old and new code in turn. Old medians count only the three prompts that succeeded in each set. Short reading: 1,184 ms for the whole old answer, 398 ms for the first new words. A 15,000-character reading: 1,422 ms and 505 ms.
- **Deployed preview before this release.** Five short questions through the public site: median 940 ms, slowest 3,213 ms. Short answers were already quick, so streaming helps most with longer ones.
- **Answer check.** Prism passed four answers that stayed within the page and flagged one that added an ocean percentage. An instruction hidden in the page did not change the summary. This is eight prompts, not an accuracy score.
- **Browser.** Chrome watched text grow, pressed Stop, confirmed nothing was saved and the question stayed, then reloaded a saved answer. This caught a Stop click that also resubmitted the question. Fixed.
- **Listening.** The next section was requested before the first ended. The silence between them was 20 ms. Generating a section takes 2.1 to 2.4 seconds.
- **Dictate.** A fake microphone played a generated sentence with fillers and a false start. A bulleted note and title appeared 2.9 seconds after stopping, then saved and reloaded.
- **Live tutor.** The real SDK talked to a simulated Sarvam voice server through four turns and a hang-up. Real Prism then marked two of four ideas covered. No real agent has been called.
- **Load.** One development machine, PostgreSQL 16 and 15 ms added to each database call. 100 guests made 500 reads with no failures, median 377 ms and p95 598 ms. Twelve simultaneous answers all finished, with first words at a 1,289 ms median.

## Deployed preview after this release

Disposable guests, sample text and generated speech. Every guest's data was deleted afterwards.

- Five short questions: first words at a 577 ms median and 1,206 ms at slowest. Answers were checked and saved at a 975 ms median. The previous build showed nothing until a 940 ms median and 3,213 ms at slowest.
- Twelve study questions, including the kinds that failed before, all finished. Text arrived in 27 to 146 pieces, so the CDN does not hold it back.
- Chrome completed streaming chat, Dictate with a fake microphone (note ready 3.6 seconds after stopping), and Teach it back on a phone-sized screen, where Prism marked two of four ideas covered. No browser errors or sideways scrolling.
- A second guest got 404 for the reading, its chat questions and Teach it back, and an empty message list.
- **Failure found.** A stopped answer reappeared after a reload. Amplify does not tell the server that the browser has left, so the answer finished and was saved. The page now removes that turn once it arrives. Checked locally with real models, including that another guest cannot delete it. This fix is not deployed yet.

## Recall, quiz and notes

Real models and sample text on a local production build unless noted.

- **Revise showed the answer first.** Due notes opened with the explanation, and notes made from Teach it back carried the start of the answer as their title. A card now shows a cue and asks. In Chrome four due cards showed no answer text. Prism scored one typed answer 2 of 3 and suggested Partly, and confirming it rescheduled the note.
- **Quizzes were broken.** The original request returned one question in four of nine tries, unreadable output in four, and three questions with an altered quote in one. Over the English and Hindi samples that is 0 good quizzes in 6.
- **The first fix was not enough.** It scored 23 of 24 in one run here, but only 5 of 8 on the deployed site. In a side-by-side test its JSON request gave 15 good replies in 24. Four were cut off after the model filled the space with blank lines. Asking for plain labelled text gave 24 of 24.
- **AI notes.** Four of nine English drafts quoted a sentence that was not in the page, so saving failed. Now the model names a line number and the server copies the text.
- **Final run through the app's own code, no retries needed.** Quizzes 24 of 24, AI notes 24 of 24, key ideas 16 of 16, follow-up questions 16 of 16, summaries 12 of 12 and connection reasons 12 of 12. English and Hindi for quizzes and notes, one sample text each. Prism refused a shopping list in 11 of 12 tries. The other ended in a writing error that no longer matters once Prism refuses.
- **Rate limit.** Scoring 80 cases four at a time reached Sarvam's per-minute limit. The evaluation script now waits. In the app a student sees "Sarvam is busy".

## Outstanding checks on 28 December

Repeat the full flow with a real account and a physical microphone. Call the live tutor with a real agent. Verify Google redirects, email delivery, private S3 access, mobile Safari, installed voices, answer accuracy and search relevance with fresh results, and all fifteen applied migrations. Run the human-labelled evaluation before reporting quality scores. See [the data format](data/README.md).

## Full PDF books · 29 December

A production build on localhost opened an invented 240-page, 15,522,701-byte PDF in Chrome. The fixture interleaved each page dictionary with an uncompressed content stream. It included an image-only test page. The test instrumented File.slice and watched outgoing requests.

- Opening the book initially read the full file because large byte ranges overlapped the page index. With 8 KiB ranges, the sum of file slices at opening was 2,136,973 bytes, including bookmark samples. This measures requested file bytes for one layout. It does not measure RAM or predict every PDF.
- Browsing, jumping to page 175, changing zoom, switching to Text and reopening the same file sent no page content. Saving that page sent only its title, language, single-page text and metadata. The adjacent page marker was absent. Reopening a studied page reused its reading. Highlighting another page saved a sticky note.
- Scanning page 199 sent one JPEG to a simulated OCR endpoint. A disposable local PostgreSQL database stored the resulting text. Deleting data removed the local bookmarks. A malformed PDF showed a readable error.
- Chrome checked 320, 390 and 1440 px layouts for the book. The existing upload, camera, chat, language and responsive checks passed with simulated providers. Phone hardware and very large PDFs remain device-dependent.

Before this release the deployed preview failed to obtain a signed live call address. Normal speech worked. A separate voice workspace secret now gates the call control. A successful real call and transcript handoff still need verification after deployment.

## Submission check on 29 December

In a fresh Chrome session, the public preview opened **Try demo** without sign-in, showed the sample reading and question field, and made the sample note due through **Revise → Skip ahead 3 days (Demo)**. The separate book link opened the shared PDF picker. The disposable guest workspaces were cleared. The public repository also loaded signed out.

The earlier live tutor issue was traced to an upstream 401. The project owner subsequently reported the integration working. The final anonymous check covered the guest experience and did not initiate a paid call. Screenshots in the guides show the deployed demo. The example question is a draft.

A clean installation with Node 22 passed 114 unit tests, lint, TypeScript and the production build. Recomputing the evaluation from the checked-in data changed only the report timestamp. The 19 migrations and five SQL suites were checked on a disposable database during the unified reader release.
