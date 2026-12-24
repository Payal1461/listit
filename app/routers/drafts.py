from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.routers.orders import to_out as order_out
from app.routers.parse import llm_dependency
from app.schemas import OrderDraft
from app.services import drafts
from app.services.ai_parser import ParseError, parse_order_text
from app.services.llm import LLMClient, LLMError
from app.services.order_service import create_order_record

router = APIRouter(prefix="/drafts", tags=["drafts"])


def get_draft_or_404(db: Session, draft_id: int) -> models.Draft:
    row = db.get(models.Draft, draft_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Draft not found")
    return row


def get_open_draft(db: Session, draft_id: int) -> models.Draft:
    row = get_draft_or_404(db, draft_id)
    if row.status != "open":
        raise HTTPException(status_code=409, detail=f"This draft is already {row.status}.")
    return row


@router.get("/{draft_id}", response_model=schemas.DraftOut)
def read_draft(draft_id: int, db: Session = Depends(get_db)):
    return drafts.to_out(get_draft_or_404(db, draft_id))


@router.post("/{draft_id}/answer", response_model=schemas.DraftOut)
def answer_question(
    draft_id: int,
    payload: schemas.DraftAnswer,
    llm: LLMClient = Depends(llm_dependency),
    db: Session = Depends(get_db),
):
    """The owner answers the follow-up question. Only missing details get filled."""
    row = get_open_draft(db, draft_id)
    draft = OrderDraft.model_validate_json(row.data)
    try:
        answer = parse_order_text(payload.text, llm)
    except (LLMError, ParseError) as e:
        raise HTTPException(status_code=502, detail=str(e))
    row.data = drafts.merge_answer(draft, answer).model_dump_json()
    db.commit()
    db.refresh(row)
    return drafts.to_out(row)


@router.patch("/{draft_id}", response_model=schemas.DraftOut)
def edit_draft(draft_id: int, payload: schemas.DraftEdit, db: Session = Depends(get_db)):
    """Correct details directly from the screen. No AI involved."""
    row = get_open_draft(db, draft_id)
    if payload.due_date is not None and payload.due_date < date.today():
        raise HTTPException(status_code=422, detail="Due date is in the past.")
    draft = OrderDraft.model_validate_json(row.data)
    row.data = drafts.apply_edit(draft, payload).model_dump_json()
    db.commit()
    db.refresh(row)
    return drafts.to_out(row)


@router.post("/{draft_id}/confirm", response_model=schemas.OrderOut, status_code=201)
def confirm_draft(draft_id: int, db: Session = Depends(get_db)):
    """Only now is the order really saved."""
    row = get_open_draft(db, draft_id)
    draft = OrderDraft.model_validate_json(row.data)
    blocking = drafts.blocking_missing(draft)
    if blocking:
        raise HTTPException(status_code=400, detail=f"Still missing: {', '.join(blocking)}")
    order = create_order_record(
        db,
        customer_name=draft.customer_name,
        items=[i.model_dump() for i in draft.items],
        total_amount=draft.total_amount,
        amount_paid=draft.amount_paid,
        due_date=draft.due_date,
    )
    row.status = "confirmed"
    db.commit()
    return order_out(order)


@router.post("/{draft_id}/cancel", response_model=schemas.DraftOut)
def cancel_draft(draft_id: int, db: Session = Depends(get_db)):
    row = get_open_draft(db, draft_id)
    row.status = "cancelled"
    db.commit()
    db.refresh(row)
    return drafts.to_out(row)
