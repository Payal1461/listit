from fastapi import APIRouter, Depends, HTTPException

from app import schemas
from app.services.ai_parser import ParseError, parse_order_text
from app.services.llm import LLMClient, LLMError, get_llm

router = APIRouter(prefix="/orders", tags=["ai"])


def llm_dependency() -> LLMClient:
    try:
        return get_llm()
    except LLMError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/parse", response_model=schemas.OrderDraft)
def parse_order(payload: schemas.ParseRequest, llm: LLMClient = Depends(llm_dependency)):
    """Understand a spoken order. Returns a DRAFT only; nothing is saved."""
    try:
        return parse_order_text(payload.text, llm)
    except LLMError as e:
        raise HTTPException(status_code=502, detail=str(e))
    except ParseError as e:
        raise HTTPException(status_code=502, detail=str(e))
