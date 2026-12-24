"""CallLog ORM model representing an incoming or outgoing call with a lead."""

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.lead import Lead


class CallLog(Base):
    """Historical and live call records linked to a Lead."""

    __tablename__ = "call_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    lead_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("leads.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    direction: Mapped[str] = mapped_column(
        String(16),
        nullable=False,
        comment="Call direction: incoming or outgoing",
    )
    handled_by: Mapped[str] = mapped_column(
        String(120),
        nullable=False,
        comment="Sales representative who handled the call",
    )
    duration_sec: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="completed")
    called_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
        index=True,
    )

    lead: Mapped["Lead"] = relationship(back_populates="call_logs")

    def __repr__(self) -> str:
        return (
            f"<CallLog id={self.id} lead_id={self.lead_id} "
            f"direction={self.direction!r} status={self.status!r}>"
        )
