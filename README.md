# ListIt (लिस्टइट)
A voice-first order list for very small sellers. Built for GHCI 27, Problem Statement 1.

**Features:** speak or type an order (Hindi, Hinglish, English); confirm before saving; give-to-customer and get-money lists; history with monthly money received; reminders via WhatsApp or SMS (the seller presses send); scheme suggestions from fixed rules; Google or email sign-in.

**Stack:** FastAPI, SQLAlchemy, PostgreSQL (Neon), Google Gemini, Firebase Authentication, plain HTML/CSS/JS.

**Run:** Python 3.10+. `pip install -r requirements.txt`, copy `.env.example` to `.env` and fill it, then `uvicorn app.main:app --reload` and open http://localhost:8000. Tests: `pytest`.

**Accuracy:** 41 of 42 test sentences fully correct (written by us, not collected from sellers; see `evals/`).

**Limits:** no "money I owe" list yet; customer phone numbers stay in the browser; not tested with real sellers.
