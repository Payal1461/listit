"""Scores parser output against hand-written expected answers."""
from app.schemas import OrderDraft

FIELDS = ["customer_name", "items", "total_amount", "amount_paid", "due_date"]


def _norm(s: str) -> str:
    return " ".join(s.casefold().split())


def _customer_ok(expected: list[str] | None, got: str | None) -> bool:
    if not expected:
        return got is None
    if got is None:
        return False
    g = _norm(got)
    return any(_norm(e) in g or g in _norm(e) for e in expected)


def _items_ok(expected: list[dict], got) -> bool:
    if len(expected) != len(got):
        return False
    unused = list(got)
    for e in expected:
        match = next(
            (
                g
                for g in unused
                if g.quantity == e["quantity"] and any(_norm(a) in _norm(g.name) for a in e["name"])
            ),
            None,
        )
        if match is None:
            return False
        unused.remove(match)
    return True


def score_case(expected: dict, draft: OrderDraft) -> dict[str, bool]:
    due = draft.due_date.isoformat() if draft.due_date else None
    return {
        "customer_name": _customer_ok(expected["customer_name"], draft.customer_name),
        "items": _items_ok(expected["items"], draft.items),
        "total_amount": draft.total_amount == expected["total_amount"],
        "amount_paid": draft.amount_paid == expected["amount_paid"],
        "due_date": due == expected["due_date"],
    }


def summarize(results: list[dict]) -> dict:
    """results: [{'id':..,'scores':{field: bool}}]"""
    n = len(results)
    per_field = {f: sum(r["scores"][f] for r in results) / n for f in FIELDS}
    exact = sum(all(r["scores"].values()) for r in results) / n
    return {"cases": n, "exact_match": exact, "per_field": per_field}
