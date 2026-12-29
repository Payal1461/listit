"""Run the parser on the eval set with the REAL AI and report accuracy.

    python -m evals.run_eval

Results are saved to evals/results.json after every case, so if the free tier
rate-limits you, just run it again and it continues where it stopped.
Use  --fresh  to start over, and  --delay 5  to change the pause between calls.
"""
import argparse
import json
import time
from datetime import date
from pathlib import Path

from app import config
from app.services.ai_parser import ParseError, parse_order_text
from app.services.llm import LLMError, get_llm
from evals.scoring import FIELDS, score_case, summarize

HERE = Path(__file__).parent
RESULTS = HERE / "results.json"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--delay", type=float, default=5.0, help="seconds between AI calls")
    ap.add_argument("--fresh", action="store_true", help="ignore saved results")
    args = ap.parse_args()

    data = json.loads((HERE / "eval_set.json").read_text(encoding="utf-8"))
    today = date.fromisoformat(data["today"])
    # An evaluation can wait out rate limits; the live app cannot.
    from app.services.llm import GeminiClient
    GeminiClient.MAX_TRIES, GeminiClient.RETRY_WAIT = 4, 8
    llm = get_llm()

    done: dict[int, dict] = {}
    if RESULTS.exists() and not args.fresh:
        saved = json.loads(RESULTS.read_text(encoding="utf-8"))
        if saved.get("model") == config.GEMINI_MODEL:
            done = {r["id"]: r for r in saved["results"]}

    for case in data["cases"]:
        if case["id"] in done:
            continue
        try:
            draft = parse_order_text(case["text"], llm, today=today)
        except (LLMError, ParseError) as e:
            print(f"Stopped at case {case['id']}: {e}")
            print("Run the same command again later to continue.")
            break
        scores = score_case(case["expected"], draft)
        done[case["id"]] = {
            "id": case["id"],
            "text": case["text"],
            "scores": scores,
            "got": draft.model_dump(mode="json", exclude={"original_text"}),
            "expected": case["expected"],
        }
        mark = "ok  " if all(scores.values()) else "FAIL"
        print(f"{mark} #{case['id']}: {case['text']}")
        RESULTS.write_text(
            json.dumps(
                {"model": config.GEMINI_MODEL, "today": data["today"], "results": list(done.values())},
                ensure_ascii=False,
                indent=1,
            ),
            encoding="utf-8",
        )
        time.sleep(args.delay)

    results = list(done.values())
    if not results:
        return
    s = summarize(results)
    print(f"\nModel: {config.GEMINI_MODEL}   Cases scored: {s['cases']} of {len(data['cases'])}")
    print(f"Whole order exactly right: {s['exact_match']:.0%}")
    for f in FIELDS:
        print(f"  {f:14s} {s['per_field'][f]:.0%}")
    print("\nWhat went wrong:")
    for r in results:
        bad = [f for f in FIELDS if not r["scores"][f]]
        if bad:
            print(f"  #{r['id']} {r['text']}")
            for f in bad:
                print(f"      {f}: expected {r['expected'].get(f)!r}, got {r['got'].get(f)!r}")


if __name__ == "__main__":
    main()
