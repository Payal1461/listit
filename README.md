# Parcha

**Aap boliye, parcha taiyaar.** A voice-first order list for very small sellers
(home bakers, tailors, tiffin makers) who don't want to fill in business software.

Built for GHCI 2027 Hackathon, Problem Statement 1: Founder's Edge.

> Status: work in progress. Backend foundation done; AI parsing, voice and UI are next.

## How it works (design rule)
**AI extracts, code calculates, the owner confirms.** The language model only turns
speech into structured fields. Totals and dues are plain code. Nothing is saved
without the owner's confirmation.

## Run it
```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```
Open http://127.0.0.1:8000 for the app, or http://127.0.0.1:8000/docs to try the API.

**Voice** uses the browser's built-in speech tools, so use **Chrome** (or Safari) and allow the
microphone. It works on `localhost`; to use it from a phone the page must be served over **HTTPS**.
Typing works everywhere.

## AI setup
1. Copy `.env.example` to `.env` and add your `GEMINI_API_KEY` (from Google AI Studio).
2. Try `POST /orders/parse` at `/docs`, e.g. `Sunita ko do blouse Friday tak, 300 baaki`.

## Measure the AI's accuracy
```bash
python -m evals.run_eval
```
Runs 42 Hindi / Hinglish / English sample orders through the real AI and prints accuracy
per field. Results are saved in `evals/results.json`; re-run to continue if rate-limited.
Use only made-up orders here, never real customer data.

## Test it
```bash
pytest
```

## Roadmap
- [x] Orders, payments, dashboard API
- [x] AI order parser (Hindi / Hinglish), tested on a 42-sentence set
- [x] Follow-up questions for missing details, read-back, confirm to save
- [x] "Who still has to pay me?" (`POST /ask`) and payment reminder drafts (`POST /reminders/draft`)
- [x] Voice input and output (browser speech), mobile-friendly screen in Hindi and English
- [ ] Deploy a demo link (HTTPS)

## India map (home page)
The map on the home page is `app/static/india-map.svg`, built from state boundaries by
`python scripts/build_india_map.py` (needs `pip install shapely numpy`). Boundary data comes from
[india-maps-data](https://github.com/udit-001/india-maps-data). It shows India's boundary as India
depicts it, so do not edit the outline by hand.
