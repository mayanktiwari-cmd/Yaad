# Yaad Evaluation Results

Generated: 2026-12-28T13:28:58.993Z

> A person gives every label in `eval/data/*.jsonl`, without seeing the model's score. The test cases were drafted with AI help and are not real student work. Sections without labels stay empty.

## 1. Grading (50 test rows, 80 total)

- Keyword baseline: exact 32.0%, within-1 80.0%, QWK 0.282
- Sarvam Prism: exact 62.0%, within-1 94.0%, QWK 0.786, "Not sure" 18.0%
- Prism 4x4 confusion matrix (rows=human 0..3, cols=pred 0..3): `[[10,5,1,0],[4,2,1,0],[0,3,10,0],[0,2,3,9]]`
- Sarvam 105B: exact 36.0%, within-1 72.0%, QWK 0.197

## 2. Connects to (20 idea pairs)
- Status: **Cases and model scores are ready. Awaiting the author's labels** (`npm run eval:label connections`).

## 3. Stuck detection (20 follow-up messages)
- Status: **Cases and model scores are ready. Awaiting the author's labels** (`npm run eval:label stuck`).

## 4. Side chat groundedness (20 questions)
- Status: **Cases and model scores are ready. Awaiting the author's labels** (`npm run eval:label sidechat`).

## 5. Page reading CER (10 photos)
- Status: **Awaiting `eval/data/ocr.jsonl`**.

## 6. Live latency
- First words of an answer (n=5): median 577 ms, slowest 1206 ms
- Answer checked and saved (n=5): median 975 ms, slowest 1427 ms

