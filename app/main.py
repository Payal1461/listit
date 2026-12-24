from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import models  # noqa: F401  (registers tables)
from app.database import Base, engine
from app.routers import ask, dashboard, drafts, orders, parse, reminders


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="Parcha API",
    description="Voice-first order list for very small sellers.",
    lifespan=lifespan,
)
app.include_router(parse.router)
app.include_router(drafts.router)
app.include_router(orders.router)
app.include_router(dashboard.router)
app.include_router(ask.router)
app.include_router(reminders.router)


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok"}
