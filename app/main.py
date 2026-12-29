import asyncio
from contextlib import asynccontextmanager, suppress
from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from app import models  # noqa: F401  (registers tables)
from app.routers import debts, history
from app.services.cleanup import purge_old_drafts
from app.auth import require_user, router as auth_router
from app.tenancy import add_owner_columns
from app.database import Base, engine
from app.services import notify
from app.routers import notify as notify_routes
from app.routers import ask, dashboard, drafts, orders, parse, payments, profile, reminders


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    add_owner_columns(engine)
    purge_old_drafts(engine)
    task = asyncio.create_task(notify.run_forever()) if notify.channels() else None
    yield
    if task:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task


app = FastAPI(
    title="ListIt API",
    description="Voice-first order list for very small sellers.",
    lifespan=lifespan,
)
signed_in = [Depends(require_user)]
app.include_router(auth_router)
app.include_router(debts.router, dependencies=[Depends(require_user)])
app.include_router(history.router, dependencies=[Depends(require_user)])
app.include_router(parse.router, dependencies=signed_in)
app.include_router(drafts.router, dependencies=signed_in)
app.include_router(orders.router, dependencies=signed_in)
app.include_router(dashboard.router, dependencies=signed_in)
app.include_router(ask.router, dependencies=signed_in)
app.include_router(reminders.router, dependencies=signed_in)
app.include_router(payments.router, dependencies=signed_in)
app.include_router(profile.router, dependencies=signed_in)
app.include_router(notify_routes.router, dependencies=signed_in)


@app.get("/health", tags=["meta"])
def health():
    return {"status": "ok"}


STATIC_DIR = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/", include_in_schema=False)
def home():
    return FileResponse(STATIC_DIR / "home" / "index.html")


@app.get("/facts", include_in_schema=False)
def facts():
    return RedirectResponse("/#facts")


@app.get("/app", include_in_schema=False)
def seller_app():
    return FileResponse(STATIC_DIR / "home" / "index.html")


@app.middleware("http")
async def always_check_for_new_files(request, call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-cache"
    return response
