"""Firebase sign-in. Off until the three FIREBASE_ values are set in .env."""
import logging
import os
import time

from fastapi import APIRouter, Header, HTTPException
from starlette.concurrency import run_in_threadpool

from app import config  # noqa: F401  (loads .env)
from app.tenancy import current_owner

router = APIRouter(prefix="/auth", tags=["auth"])


def _env(name: str) -> str:
    # tolerate quotes, commas and spaces copied from the firebaseConfig block
    return os.getenv(name, "").strip().strip(",").strip().strip("\"'")


def settings() -> dict:
    values = {
        "apiKey": _env("FIREBASE_API_KEY"),
        "authDomain": _env("FIREBASE_AUTH_DOMAIN"),
        "projectId": _env("FIREBASE_PROJECT_ID"),
    }
    return {"enabled": all(values.values()), **values}


# A token already checked is trusted until it expires, so Google is not asked on every request.
_checked: dict[tuple[str, str], tuple[str, float]] = {}


def verify_token(token: str, project: str) -> str:
    """Return the user's id, or raise ValueError."""
    known = _checked.get((token, project))
    if known and known[1] > time.time():
        return known[0]

    from google.auth.transport import requests
    from google.oauth2 import id_token

    claims = id_token.verify_firebase_token(token, requests.Request(), audience=project, clock_skew_in_seconds=10)
    if not claims or claims.get("iss") != f"https://securetoken.google.com/{project}":
        raise ValueError("wrong token")
    by_password = claims.get("firebase", {}).get("sign_in_provider") == "password"
    if by_password and not claims.get("email_verified"):
        raise ValueError("email not verified")
    if claims.get("exp"):
        if len(_checked) > 1000:
            _checked.clear()
        _checked[(token, project)] = (claims["sub"], claims["exp"])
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
        except Exception as error:
            logging.getLogger("uvicorn.error").warning("Sign-in rejected: %s", error)
            raise HTTPException(401, "Please sign in again")
    current_owner.set(owner)


@router.get("/config")
def auth_config():
    return settings()
