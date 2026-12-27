"""Drafts are temporary. Confirmed orders are kept; old drafts are removed."""
from datetime import timedelta

from sqlalchemy import delete

from app import models

KEEP_DAYS = 30


def purge_old_drafts(engine) -> None:
    cutoff = models._now() - timedelta(days=KEEP_DAYS)
    with engine.begin() as connection:
        connection.execute(delete(models.Draft.__table__).where(models.Draft.__table__.c.created_at < cutoff))
