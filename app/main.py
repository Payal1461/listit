from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from app import models  # noqa: F401  (registers tables)
from app.database import Base, engine
from app.routers import ask, dashboard, drafts, orders, parse, payments, profile, reminders


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="ListIt API",
    description="Voice-first order list for very small sellers.",
    lifespan=lifespan,
)
app.include_router(parse.router)
app.include_router(drafts.router)
app.include_router(orders.router)
app.include_router(dashboard.router)
app.include_router(ask.router)
app.include_router(reminders.router)
app.include_router(payments.router)
app.include_router(profile.router)


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok"}


STATIC_DIR = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/", include_in_schema=False)
def home():
    return FileResponse(STATIC_DIR / "home.html")


@app.get("/facts", include_in_schema=False)
def facts():
    return RedirectResponse("/#facts")


@app.get("/app", include_in_schema=False)
def seller_app():
    return FileResponse(STATIC_DIR / "index.html")
