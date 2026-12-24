"""Lead ORM model representing an enquiry in CallPulse."""

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Index, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.call_log import CallLog


class Lead(Base):
    """Sales enquiry/lead identified uniquely by normalized Indian phone number."""

    __tablename__ = "leads"
    __table_args__ = (
        Index("ix_leads_phone_number_btree", "phone_number", unique=True, postgresql_using="btree"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    phone_number: Mapped[str] = mapped_column(
        String(16),
        unique=True,
        index=True,
        nullable=False,
        comment="Normalized E.164 Indian mobile number (+91XXXXXXXXXX)",
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    location: Mapped[str | None] = mapped_column(String(120), nullable=True)
    father_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    mother_name: Mapped[str | None] = mapped_column(String(120), nullable=True)
    pipeline: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        index=True,
        comment="Source pipeline: Webinar, Seminar, Meta Ads, or College Data",
    )
    pipeline_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    assigned_rep: Mapped[str | None] = mapped_column(String(120), nullable=True)
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="New")
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    call_logs: Mapped[list["CallLog"]] = relationship(
        back_populates="lead",
        cascade="all, delete-orphan",
        order_by="desc(CallLog.called_at)",
    )

    def __repr__(self) -> str:
        return f"<Lead id={self.id} phone={self.phone_number!r} name={self.name!r} pipeline={self.pipeline!r}>"
