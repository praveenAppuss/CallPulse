"""ORM model exports and safe database schema initialization helper."""

from sqlalchemy import text

from app.database import Base, engine
from app.models.call_log import CallLog
from app.models.lead import Lead
from app.models.user import User


def ensure_call_log_columns() -> None:
    """Safely add Stage 4.5 fallback routing columns to existing PostgreSQL databases."""
    statements = [
        "ALTER TABLE call_logs ADD COLUMN IF NOT EXISTS routed_to VARCHAR(120)",
        "ALTER TABLE call_logs ADD COLUMN IF NOT EXISTS original_rep VARCHAR(120)",
        "ALTER TABLE call_logs ADD COLUMN IF NOT EXISTS is_fallback BOOLEAN NOT NULL DEFAULT FALSE",
        "ALTER TABLE call_logs ADD COLUMN IF NOT EXISTS outcome VARCHAR(32) NOT NULL DEFAULT 'completed'",
        "ALTER TABLE call_logs ADD COLUMN IF NOT EXISTS rejected_by TEXT",
    ]
    with engine.begin() as conn:
        for stmt in statements:
            conn.execute(text(stmt))


def init_db() -> None:
    """Create all registered database tables and apply safe column additions."""
    Base.metadata.create_all(bind=engine)
    ensure_call_log_columns()


__all__ = ["Base", "Lead", "CallLog", "User", "init_db", "ensure_call_log_columns"]
