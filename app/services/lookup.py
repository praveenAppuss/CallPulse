"""Ultra-fast indexed lead lookup service with call count aggregation."""

import time
from typing import Any

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models import CallLog, Lead


def serialize_call_log(call: CallLog) -> dict[str, Any]:
    """Serialize a CallLog ORM instance into a JSON-ready dictionary."""
    return {
        "id": call.id,
        "lead_id": call.lead_id,
        "direction": call.direction,
        "handled_by": call.handled_by,
        "duration_sec": call.duration_sec,
        "summary": call.summary,
        "status": call.status,
        "routed_to": call.routed_to,
        "original_rep": call.original_rep,
        "is_fallback": bool(call.is_fallback),
        "outcome": call.outcome,
        "called_at": call.called_at.isoformat() if call.called_at else None,
    }


def lookup_lead_by_phone(
    db: Session,
    normalized_phone: str,
    recent_limit: int = 10,
) -> dict[str, Any]:
    """Lookup a lead by normalized E.164 phone number and aggregate call metrics.

    Uses the unique B-tree index on ``leads.phone_number`` and a single aggregate
    query on ``call_logs`` to keep latency well under 1 second.
    """
    start = time.perf_counter()

    lead = db.execute(
        select(Lead).where(Lead.phone_number == normalized_phone)
    ).scalar_one_or_none()

    if lead is None:
        lookup_ms = round((time.perf_counter() - start) * 1000, 2)
        return {
            "found": False,
            "status": "NEW_CALLER",
            "phone_number": normalized_phone,
            "normalized_phone": normalized_phone,
            "lead": None,
            "incoming_count": 0,
            "outgoing_count": 0,
            "total_calls": 0,
            "last_handler": None,
            "recent_calls": [],
            "lookup_ms": lookup_ms,
        }

    counts_row = db.execute(
        select(
            func.coalesce(
                func.sum(case((CallLog.direction == "incoming", 1), else_=0)), 0
            ).label("incoming_count"),
            func.coalesce(
                func.sum(case((CallLog.direction == "outgoing", 1), else_=0)), 0
            ).label("outgoing_count"),
            func.count(CallLog.id).label("total_calls"),
        ).where(CallLog.lead_id == lead.id)
    ).one()

    recent_calls_rows = db.execute(
        select(CallLog)
        .where(CallLog.lead_id == lead.id)
        .order_by(CallLog.called_at.desc(), CallLog.id.desc())
        .limit(recent_limit)
    ).scalars().all()

    incoming_count = int(counts_row.incoming_count or 0)
    outgoing_count = int(counts_row.outgoing_count or 0)
    total_calls = int(counts_row.total_calls or 0)
    last_handler = recent_calls_rows[0].handled_by if recent_calls_rows else None
    recent_calls = [serialize_call_log(c) for c in recent_calls_rows]

    lookup_ms = round((time.perf_counter() - start) * 1000, 2)

    return {
        "found": True,
        "status": "KNOWN_LEAD",
        "lead_id": lead.id,
        "phone_number": lead.phone_number,
        "normalized_phone": lead.phone_number,
        "name": lead.name,
        "location": lead.location,
        "father_name": lead.father_name,
        "mother_name": lead.mother_name,
        "pipeline": lead.pipeline,
        "pipeline_notes": lead.pipeline_notes,
        "assigned_rep": lead.assigned_rep,
        "lead_status": lead.status,
        "created_at": lead.created_at.isoformat() if lead.created_at else None,
        "incoming_count": incoming_count,
        "outgoing_count": outgoing_count,
        "total_calls": total_calls,
        "last_handler": last_handler,
        "recent_calls": recent_calls,
        "lookup_ms": lookup_ms,
    }
