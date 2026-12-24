"""ORM model exports and database table initialization helper."""

from app.database import Base, engine
from app.models.call_log import CallLog
from app.models.lead import Lead
from app.models.user import User


def init_db() -> None:
    """Create all registered database tables if they do not yet exist."""
    Base.metadata.create_all(bind=engine)


__all__ = ["Base", "Lead", "CallLog", "User", "init_db"]
