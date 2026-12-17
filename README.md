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
Open http://127.0.0.1:8000/docs to try the API.

## Test it
```bash
pytest
```

## Roadmap
- [x] Orders, payments, dashboard API
- [ ] AI order parser (Hindi / Hinglish)
- [ ] Follow-up questions for missing details
- [ ] "Who still has to pay me?" and payment reminder drafts
- [ ] Voice input and output
- [ ] Mobile-friendly UI
