# Reading and revision

[Back to Yaad](../README.md) · [Open the app](https://preview-4vg2--yaad.amplify.app)

## Read a full book

Open [Book or PDF](https://preview-4vg2--yaad.amplify.app/read?mode=book) and choose a PDF on your device. Yaad checks its size and page count locally.

- **Up to 5 MB and 10 pages** open in a continuous scroll. Choose **Read PDF text** to send the document to Sarvam and save the reading, or continue on your device page by page.
- **Above either limit**, Yaad loads pages as you read. Jump to a chapter by page number, switch to flowing text or zoom the original. Open the same file again in the same browser and workspace to resume. The browser keeps a local bookmark and references to pages you studied. It does not keep a second copy of the book.
- **Browse** uses PDF.js byte ranges and renders the current page. Books bypass the 5 MB and ten-page cloud upload limits. Device memory, file layout and PDF support still matter. Use an unlocked PDF. A damaged index may require reading much more data.
- **Study this page** saves the filename with the page number and the current page’s text to Library. Use the same chat, highlights, notebook, Teach it back, quiz and revision tools as for a scan. Study tools see the saved page, not the whole book. **Listen** sends text for speech only on request.
- **Scan this page** sends one rendered page to Document AI for a scan without usable text. Only the resulting text and page title go into Library. Private cloud originals remain available for normal uploads.
- **Delete my data** clears the workspace and local bookmarks on this browser. Clear site data separately on other devices.

## Study tools

| Page | What students can do |
|---|---|
| Home | Resume one of three recent readings at a saved paragraph or PDF page. Use the daily plan and follow links between related ideas. |
| Read | Read a full PDF locally, scan JPEG or PNG, upload a short PDF (10 pages, 5 MB) or import an arXiv paper. View the original when available, chat, summarise, take a quiz and practise recall. |
| Learn anything | Ask by text or voice, read or listen to a direct explanation and check short supporting facts against their sources. |
| Library and Notes | Search readings, saved chats and notes. Compare up to three readings. Organise notes into subject folders and print or save a PDF. |
| Revise | Recall a due idea by voice or text before the note appears. Prism suggests a result and the student decides. Reviews follow a 2, 3, 7, 14 and 30 day schedule. Partial recall repeats an interval. A miss resets it to two days. |
| Profile | Edit name and profession, choose a theme, inspect activity and weak ideas, sign in or delete workspace data. |

## A practice session

1. Select a phrase or short sentence in Text and choose **+ Flashcard**. Yaad hides a long word locally. Open **Notes → Sticky notes** to reveal the answer or edit the prompt.
2. Practise for up to three rounds and 2,500 characters total. Starting the microphone stops playback. Review each transcript before sending. Only your explanations count towards coverage. The recap lasts until you leave or restart. Home keeps the latest coverage per reading.
3. Return to Home for up to three suggestions. Due reviews come first, then missed and uncertain ideas from your twelve latest checks. The map shows up to six saved connections. A profession in Profile helps tailor examples.
4. Compare two or three readings in Library. The model receives the opening 4,500 characters of each. Search is literal and returns up to 40 recent matches. In Notes, expand **Subject folder** to file a note or use the browser’s **Save as PDF** print destination.

## 24-hour memory challenge

The first Teach it back check with revision enabled starts one challenge per reading. The database fixes the initial score and unlock time. Extra practice leaves both unchanged. Existing readings qualify on their next enabled check. No historical scores are backfilled.

After 24 hours open **Revise → Start challenge**. Explain the reading from memory by voice or text, edit the transcript and submit once. Prism checks the same ideas. Expand the comparison to see covered, missed and uncertain ideas. Only covered ideas count towards the percentage. The comparison shows coverage on two attempts, including any intervening practice.

Confirmed misses enter the regular spaced queue. Existing reviews keep their dates and intervals. Revise shows the next 50 challenges and the latest ten comparisons. Deleting the reading removes its challenge. The test in `tests/sql/memory.sql` uses a disposable database and rolls back its fixtures.

## Try a review immediately

Choose **Try demo** on Home, then **Revise → Skip ahead 3 days (Demo)**. This makes the sample review due immediately. The 24-hour challenge keeps its original unlock time. Answer from memory and choose **Check my recall**, or use **I don’t remember** to reveal the note. Pick a rating to schedule the next review.

![A sample note due for review, with the explanation hidden until the learner tries](images/revise.png)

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

## Verify saved notes

Save a sticky note and a notebook page, then reload each tab. Open a saved passage in Read, choose **Still don't get it**, check the draft against the source, and accept it. Reload Notes and confirm the new AI note and one review due in two days. Open a separate private session and confirm the first session’s notes stay private.

Notes load 20 at a time per tab. If a save times out, retry from the same editor without changing the text. The submission ID stays in memory until the save succeeds. If you reload or edit the text, check for a previous save before submitting again.
