"""Call lifecycle endpoints: accept, reject-with-fallback, and end-call duration tracking."""

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CallLog, Lead
from app.routers.webhook import choose_target_rep
from app.services.lookup import lookup_lead_by_phone, serialize_call_log
from app.websocket import manager

router = APIRouter(prefix="/api/calls", tags=["calls"])


class CallActionRequest(BaseModel):
    """Payload for accepting or rejecting an incoming call."""

    rep_name: str = Field(..., min_length=1, max_length=120)
    reason: str | None = Field(default=None, max_length=250)


class CallEndRequest(BaseModel):
    """Payload for ending an active call and saving its talk duration."""

    duration_sec: int = Field(default=0, ge=0)
    handled_by: str | None = Field(default=None, max_length=120)
    summary: str | None = None


def _get_call_and_lead(db: Session, call_id: int) -> tuple[CallLog, Lead]:
    call = db.execute(select(CallLog).where(CallLog.id == call_id)).scalar_one_or_none()
    if call is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"CallLog {call_id} not found.",
        )
    lead = db.execute(select(Lead).where(Lead.id == call.lead_id)).scalar_one_or_none()
    if lead is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lead {call.lead_id} not found.",
        )
    return call, lead


def _parse_rejected_by(raw: str | None) -> list[str]:
    if not raw:
        return []
    return [part.strip() for part in raw.split(",") if part.strip()]


def _serialize_enriched_call(call: CallLog, lead: Lead) -> dict[str, Any]:
    data = serialize_call_log(call)
    data["lead_name"] = lead.name
    data["lead_phone"] = lead.phone_number
    data["lead_pipeline"] = lead.pipeline
    data["lead_location"] = lead.location
    return data


@router.post("/{call_id}/accept")
async def accept_call(
    call_id: int,
    payload: CallActionRequest,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Mark a ringing call as answered by the given sales rep and broadcast CALL_UPDATED."""
    call, lead = _get_call_and_lead(db, call_id)
    rep_name = payload.rep_name.strip()

    call.outcome = "answered"
    call.status = "answered"
    call.handled_by = rep_name
    call.routed_to = rep_name
    call.summary = payload.reason or f"Call answered by {rep_name}"
    db.commit()
    db.refresh(call)

    enriched = _serialize_enriched_call(call, lead)
    await manager.broadcast(
        {
            "event": "CALL_UPDATED",
            "action": "accepted",
            "call": enriched,
        }
    )
    return enriched


@router.post("/{call_id}/reject")
async def reject_call(
    call_id: int,
    payload: CallActionRequest,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Record a rejection and immediately route to the next available rep (or mark missed)."""
    call, lead = _get_call_and_lead(db, call_id)
    rep_name = payload.rep_name.strip()

    rejected_list = _parse_rejected_by(call.rejected_by)
    if rep_name.lower() not in {name.lower() for name in rejected_list}:
        rejected_list.append(rep_name)
    call.rejected_by = ", ".join(rejected_list)

    if not call.original_rep:
        call.original_rep = lead.assigned_rep or rep_name

    # Find next available rep who has not yet rejected this call
    next_rep, _, _ = choose_target_rep(
        db,
        assigned_rep=None,
        exclude_names=set(rejected_list),
    )

    if next_rep:
        call.routed_to = next_rep
        call.handled_by = next_rep
        call.is_fallback = True
        call.outcome = "ringing"
        call.status = "ringing"
        reason_label = payload.reason or "Rejected"
        call.summary = f"{reason_label} by {rep_name}; fallback routed to {next_rep}"
        db.commit()
        db.refresh(call)

        enriched = _serialize_enriched_call(call, lead)
        lookup_result = lookup_lead_by_phone(db, lead.phone_number, recent_limit=10)
        ws_incoming = {
            "event": "INCOMING_CALL",
            "status": "KNOWN_LEAD",
            "found": True,
            "lead_id": lead.id,
            "call_log_id": call.id,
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
            "direction": "incoming",
            "handled_by": next_rep,
            "routed_to": next_rep,
            "original_rep": call.original_rep,
            "is_fallback": True,
            "fallback_reason": payload.reason or "Rejected",
            "outcome": "ringing",
            "call_status": "ringing",
            "incoming_count": lookup_result.get("incoming_count", 0),
            "outgoing_count": lookup_result.get("outgoing_count", 0),
            "total_calls": lookup_result.get("total_calls", 0),
            "last_handler": rep_name,
            "recent_calls": lookup_result.get("recent_calls", []),
            "lookup_ms": lookup_result.get("lookup_ms", 0),
            "latency_ms": lookup_result.get("lookup_ms", 0),
            "called_at": call.called_at.isoformat() if call.called_at else None,
        }
        await manager.broadcast(
            {
                "event": "CALL_UPDATED",
                "action": "rejected_fallback",
                "rejected_by": rep_name,
                "call": enriched,
            }
        )
        await manager.broadcast(ws_incoming)
        return {
            "status": "fallback_routed",
            "routed_to": next_rep,
            "rejected_by": rejected_list,
            "call": enriched,
        }

    # No remaining available reps -> mark call missed
    call.routed_to = None
    call.outcome = "missed"
    call.status = "missed"
    call.summary = (
        f"Call missed after rejection/timeout ({', '.join(rejected_list)}). "
        "No available sales reps left."
    )
    db.commit()
    db.refresh(call)

    enriched = _serialize_enriched_call(call, lead)
    await manager.broadcast(
        {
            "event": "CALL_UPDATED",
            "action": "missed",
            "rejected_by": rep_name,
            "call": enriched,
        }
    )
    return {
        "status": "missed",
        "routed_to": None,
        "rejected_by": rejected_list,
        "call": enriched,
    }


@router.post("/{call_id}/end")
async def end_call(
    call_id: int,
    payload: CallEndRequest,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """End an active call, persist duration_sec, and broadcast CALL_UPDATED."""
    call, lead = _get_call_and_lead(db, call_id)

    call.duration_sec = max(0, int(payload.duration_sec))
    if payload.handled_by and payload.handled_by.strip():
        call.handled_by = payload.handled_by.strip()
        call.routed_to = payload.handled_by.strip()
    call.outcome = "answered"
    call.status = "completed"
    if payload.summary and payload.summary.strip():
        call.summary = payload.summary.strip()
    elif not call.summary or call.summary.startswith("Call answered"):
        call.summary = f"Completed call handled by {call.handled_by} ({call.duration_sec}s)"

    db.commit()
    db.refresh(call)

    enriched = _serialize_enriched_call(call, lead)
    await manager.broadcast(
        {
            "event": "CALL_UPDATED",
            "action": "ended",
            "call": enriched,
        }
    )
    return enriched
