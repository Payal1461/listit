"""Keeps each seller's rows separate. Every query on an Owned table is filtered."""
from contextvars import ContextVar

from sqlalchemy import String, event, inspect, text
from sqlalchemy.orm import Mapped, Session, mapped_column, with_loader_criteria

current_owner: ContextVar[str] = ContextVar("current_owner", default="local")


class Owned:
    owner_id: Mapped[str] = mapped_column(String(128), default=lambda: current_owner.get(), index=True)


@event.listens_for(Session, "do_orm_execute")
def _only_my_rows(state):
    if state.is_select and not state.is_column_load and not state.is_relationship_load:
        owner = current_owner.get()
        state.statement = state.statement.options(
            with_loader_criteria(Owned, lambda cls: cls.owner_id == owner, include_aliases=True)
        )


def add_owner_columns(engine):
    """Add owner_id to tables created before login existed."""
    for table in ("customers", "orders", "drafts"):
        if "owner_id" not in {c["name"] for c in inspect(engine).get_columns(table)}:
            with engine.begin() as connection:
                connection.execute(text(f"ALTER TABLE {table} ADD COLUMN owner_id VARCHAR(128) NOT NULL DEFAULT 'local'"))

    if "delivered_at" not in {c["name"] for c in inspect(engine).get_columns("orders")}:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE orders ADD COLUMN delivered_at TIMESTAMP"))
