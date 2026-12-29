"""Follow-up questions, read-back sentences and merging answers into a draft.

All plain code: the AI is only used to understand the owner's spoken answer.
"""
from app import models, schemas
from app.schemas import DraftItem, OrderDraft
from app.services.ai_parser import compute_missing

# Order in which missing details are asked
QUESTION_ORDER = ["customer_name", "items", "total_amount", "amount_paid", "due_date"]

QUESTIONS = {
    "customer_name": ("Whose order is this?", "यह ऑर्डर किसका है?"),
    "items": ("What did they order, and how many?", "उन्होंने क्या ऑर्डर किया, और कितना?"),
    "total_amount": ("What is the total amount?", "कुल कितने पैसे हुए?"),
    "amount_paid": (
        "How much has been paid so far? It looks more than the total.",
        "अब तक कितने पैसे मिल चुके हैं? अभी यह कुल से ज़्यादा लग रहा है।",
    ),
    "due_date": ("Which date is it due?", "किस तारीख तक देना है?"),
}

HI_MONTHS = ["", "जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई",
             "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"]
EN_MONTHS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def blocking_missing(draft: OrderDraft) -> list[str]:
    """Details that stop the order being saved. A due date is optional, so it never blocks."""
    return [f for f in draft.missing_fields if f != "due_date"]


def next_question(draft: OrderDraft) -> schemas.Question | None:
    for field in QUESTION_ORDER:
        if field in draft.missing_fields:
            en, hi = QUESTIONS[field]
            return schemas.Question(field=field, text_en=en, text_hi=hi)
    return None


def read_back(draft: OrderDraft) -> tuple[str | None, str | None]:
    """Sentences the app reads aloud before saving. None until nothing is missing."""
    if blocking_missing(draft) or draft.total_amount is None or draft.customer_name is None:
        return None, None
    items = ", ".join(f"{i.name} x{i.quantity}" for i in draft.items)
    bal = draft.total_amount - draft.amount_paid
    d = draft.due_date
    en_due = f", due {d.day} {EN_MONTHS[d.month]}" if d else ""
    hi_due = f", तारीख {d.day} {HI_MONTHS[d.month]}" if d else ""
    en = (f"{draft.customer_name}: {items}. Total Rs {draft.total_amount}, "
          f"paid Rs {draft.amount_paid}, balance Rs {bal}{en_due}. Is this correct?")
    hi = (f"{draft.customer_name}: {items}। कुल ₹{draft.total_amount}, "
          f"मिले ₹{draft.amount_paid}, बाकी ₹{bal}{hi_due}। क्या यह सही है?")
    return en, hi


def refresh(draft: OrderDraft) -> OrderDraft:
    """Recompute total (if every item has a price) and the missing list."""
    if draft.total_amount is None and draft.items and all(i.unit_price is not None for i in draft.items):
        draft.total_amount = sum(i.quantity * i.unit_price for i in draft.items)
    draft.missing_fields = compute_missing(
        draft.customer_name, draft.items, draft.total_amount, draft.amount_paid
    )
    return draft


def merge_answer(draft: OrderDraft, answer: OrderDraft) -> OrderDraft:
    """Fill ONLY the details that were missing, using what the owner just said."""
    d = draft.model_copy(deep=True)
    missing = set(draft.missing_fields)
    if "customer_name" in missing and answer.customer_name:
        d.customer_name = answer.customer_name
    if "items" in missing and answer.items:
        d.items = answer.items
    if "total_amount" in missing and answer.total_amount is not None:
        d.total_amount = answer.total_amount
    if "amount_paid" in missing:
        value = answer.amount_paid or answer.total_amount  # a lone number is parsed as a total
        if value is not None:
            d.amount_paid = value
    if "due_date" in missing and answer.due_date:
        d.due_date = answer.due_date
    return refresh(d)


def apply_edit(draft: OrderDraft, edit: schemas.DraftEdit) -> OrderDraft:
    d = draft.model_copy(deep=True)
    changes = edit.model_dump(exclude_unset=True)
    if "customer_name" in changes:
        d.customer_name = " ".join(changes["customer_name"].split())
    if "items" in changes:
        d.items = [DraftItem(**i) for i in changes["items"]]
    if "total_amount" in changes:
        d.total_amount = changes["total_amount"]
    if "amount_paid" in changes:
        d.amount_paid = changes["amount_paid"] or 0
    if "due_date" in changes:
        d.due_date = changes["due_date"]
    return refresh(d)


def to_out(row: models.Draft) -> schemas.DraftOut:
    draft = OrderDraft.model_validate_json(row.data)
    en, hi = read_back(draft)
    return schemas.DraftOut(
        **draft.model_dump(),
        draft_id=row.id,
        status=row.status,
        next_question=next_question(draft),
        read_back_en=en,
        read_back_hi=hi,
        ready_to_confirm=row.status == "open" and not blocking_missing(draft),
    )


def to_summary(row: models.Draft) -> schemas.DraftSummary:
    draft = OrderDraft.model_validate_json(row.data)
    q = next_question(draft)
    en, hi = read_back(draft)
    return schemas.DraftSummary(
        read_back_en=en,
        draft_id=row.id,
        customer_name=draft.customer_name,
        original_text=draft.original_text,
        missing_fields=draft.missing_fields,
        next_question_en=q.text_en if q else None,
        next_question_hi=q.text_hi if q else None,
        read_back_hi=hi,
    )
