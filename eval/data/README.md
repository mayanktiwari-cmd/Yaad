# Evaluation cases

One JSON object per line. Fields starting with `human` are given by a person with `npm run eval:label` and start as `null`. Scripts never write them.

| File | Cases | A person decides |
|---|---|---|
| `grading.jsonl` | 80 student answers, 30 `tune` and 50 `test` | `human_score` from 0 to 3 |
| `stuck.jsonl` | 20 messages after a passage | `human`: is the student still stuck? |
| `connections.jsonl` | 20 pairs of ideas | `human`: would the link help a student? |
| `sidechat.jsonl` | 20 questions with the app's answer | `human`: does the reading support the whole answer? |
| `ocr.jsonl` | Not started. Up to 10 page photos | `{"ocr_text": "...", "human_text": "..."}` |
| `latency.jsonl` | Measured on a deployed site by `eval/latency.mjs --save` | Nothing |

The cases were drafted with AI help and are not real student work. `prism_score`, `prism_top_prob`, `sarvam105b_score`, `predicted` and `answer` come from the app's own code through `npm run eval:predict`. The labelling tool does not show scores.
