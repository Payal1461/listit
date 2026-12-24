from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import schemas
from app.database import get_db
from app.routers.parse import llm_dependency
from app.services.ai_parser import ParseError
from app.services.ask import answer_question
from app.services.llm import LLMClient, LLMError

router = APIRouter(tags=["ask"])


@router.post("/ask", response_model=schemas.AskOut)
def ask(
    payload: schemas.AskRequest,
    llm: LLMClient = Depends(llm_dependency),
    db: Session = Depends(get_db),
):
    """Ask things like "kiska paisa baaki hai?". The answer always comes from the database."""
    try:
        return answer_question(db, payload.question, llm)
    except (LLMError, ParseError) as e:
        raise HTTPException(status_code=502, detail=str(e))
