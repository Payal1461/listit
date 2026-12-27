from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import models, schemas
from app.database import get_db
from app.services import drafts
from app.services.direction import i_owe
from app.services.ai_parser import ParseError, parse_order_text
from app.services.llm import LLMClient, LLMError, get_llm

router = APIRouter(prefix="/orders", tags=["ai"])


def llm_dependency() -> LLMClient:
    try:
        return get_llm()
    except LLMError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/parse", response_model=schemas.DraftOut)
def parse_order(
    payload: schemas.ParseRequest,
    llm: LLMClient = Depends(llm_dependency),
    db: Session = Depends(get_db),
):
    """Understand a spoken order and keep it as a DRAFT. It becomes a real order only
    after the owner confirms (POST /drafts/{id}/confirm)."""
    if i_owe(payload.text):
        raise HTTPException(422, "This is money YOU have to give (आपको देना है), so it was not saved under Get money.")
    try:
        draft = parse_order_text(payload.text, llm)
    except (LLMError, ParseError) as e:
        raise HTTPException(status_code=502, detail=str(e))
    row = models.Draft(data=draft.model_dump_json())
    db.add(row)
    db.commit()
    db.refresh(row)
    return drafts.to_out(row)
