# Human-Labelled Evaluation Datasets

Place your hand-labelled JSONL files here (one JSON object per line), then run:

```bash
npm run eval
```

Files read by `eval/run.ts`:
- `grading.jsonl`: `{"split":"tune"|"test","user_answer":"...","reference_answer":"...","human_score":0|1|2|3,"prism_score":0..3,"prism_top_prob":0..1,"sarvam105b_score":0..3}`
- `connections.jsonl`: `{"predicted":true|false,"human":true|false}`
- `stuck.jsonl`: `{"predicted":true|false,"human":true|false}`
- `sidechat.jsonl`: `{"supported_human":true|false,"supported_pred":true|false}`
- `ocr.jsonl`: `{"ocr_text":"...","human_text":"..."}`
- `latency.jsonl`: `{"step":"doc_ai"|"side_chat"|"quiz"|"prism_grade","ms":1234}`
