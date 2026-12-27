"""Firebase sign-in. Off until the three FIREBASE_ values are set in .env."""
import os

from fastapi import APIRouter, Header, HTTPException
from starlette.concurrency import run_in_threadpool

from app import config  # noqa: F401  (loads .env)
from app.tenancy import current_owner

router = APIRouter(prefix="/auth", tags=["auth"])


def settings() -> dict:
    values = {
        "apiKey": os.getenv("FIREBASE_API_KEY", ""),
        "authDomain": os.getenv("FIREBASE_AUTH_DOMAIN", ""),
        "projectId": os.getenv("FIREBASE_PROJECT_ID", ""),
    }
    return {"enabled": all(values.values()), **values}


def verify_token(token: str, project: str) -> str:
    """Return the user's id, or raise ValueError."""
    from google.auth.transport import requests
    from google.oauth2 import id_token

    claims = id_token.verify_firebase_token(token, requests.Request(), audience=project)
    if not claims or claims.get("iss") != f"https://securetoken.google.com/{project}":
        raise ValueError("wrong token")
    by_password = claims.get("firebase", {}).get("sign_in_provider") == "password"
    if by_password and not claims.get("email_verified"):
        raise ValueError("email not verified")
    return claims["sub"]


# async, so the owner set here is visible to the endpoint that runs next
async def require_user(authorization: str = Header(default="")):
    conf = settings()
    owner = "local"
    if conf["enabled"]:
        if not authorization.startswith("Bearer "):
            raise HTTPException(401, "Please sign in")
        try:
            owner = await run_in_threadpool(verify_token, authorization[7:], conf["projectId"])
        except Exception:
            raise HTTPException(401, "Please sign in again")
    current_owner.set(owner)


@router.get("/config")
def auth_config():
    return settings()
