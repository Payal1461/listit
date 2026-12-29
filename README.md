# ListIt (लिस्टइट)
A voice-first order list for very small sellers. Built for GHCI 27, Problem Statement 1.

**Features:** speak or type an order (Hindi, Hinglish, English); confirm before saving; ask money questions by voice; To Deliver, Money Due and Please Confirm lists; money you have to pay; customer history; graphs with read-aloud explanations; customer reminders via WhatsApp or SMS, written from fixed templates and signed by the seller (the seller presses send); optional automatic delivery-date reminders to the seller through Twilio; scheme suggestions from fixed rules on the type of work and saved orders; Google or email sign-in.

**Screens:** source in `manus-ui/`. After editing, run `npm install && npm run build` there.

**Stack:** FastAPI, SQLAlchemy, PostgreSQL (Neon), Google Gemini, Firebase Authentication, plain HTML/CSS/JS.

**Run:** Python 3.10+. `pip install -r requirements.txt`, copy `.env.example` to `.env` and fill it, then `uvicorn app.main:app --reload` and open http://localhost:8000. Tests: `pytest`.

**Accuracy:** 41 of 42 test sentences fully correct (written by us, not collected from sellers; see `evals/`).

**Limits:** customer phone numbers stay in the browser; not tested with real sellers.
