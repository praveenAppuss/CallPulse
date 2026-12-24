"""Telephony-agnostic incoming call webhook with smart rep fallback routing."""

import time
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CallLog, User
from app.schemas import IncomingCallPayload
from app.services.lookup import lookup_lead_by_phone, serialize_call_log
from app.utils.phone import normalize_indian_phone
from app.websocket import manager

router = APIRouter(prefix="/api", tags=["webhook"])


def choose_target_rep(
    db: Session,
    assigned_rep: str | None,
    exclude_names: set[str] | None = None,
) -> tuple[str | None, str | None, bool]:
    """Choose the best available sales rep for an incoming call.

    Returns ``(routed_to, original_rep, is_fallback)``.
    """
    excluded = {name.strip().lower() for name in (exclude_names or set()) if name.strip()}
    reps = (
        db.execute(select(User).where(User.role == "rep").order_by(User.id.asc()))
        .scalars()
        .all()
    )

    original_rep = assigned_rep.strip() if assigned_rep and assigned_rep.strip() else None

    if original_rep:
        assigned_user = next(
            (rep for rep in reps if rep.name.strip().lower() == original_rep.lower()),
            None,
        )
        if (
            assigned_user is not None
            and assigned_user.availability == "available"
            and assigned_user.name.strip().lower() not in excluded
        ):
            return assigned_user.name, original_rep, False

    # Assigned rep is on_leave, busy, excluded, or not in users table -> pick next available rep
    for rep in reps:
        if rep.availability == "available" and rep.name.strip().lower() not in excluded:
            return rep.name, original_rep or rep.name, original_rep is not None and (
                rep.name.strip().lower() != original_rep.lower()
            )

    return None, original_rep, original_rep is not None


@router.post("/incoming-call")
async def handle_incoming_call(
    payload: IncomingCallPayload,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Process an incoming call webhook, apply smart rep routing, and broadcast over WS."""
    total_start = time.perf_counter()

    try:
        normalized_phone = normalize_indian_phone(payload.phone_number)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    lookup_result = lookup_lead_by_phone(db, normalized_phone, recent_limit=10)
    called_at = datetime.now(timezone.utc)

    if not lookup_result["found"]:
        routed_to, original_rep, is_fallback = choose_target_rep(
            db,
            payload.handled_by if payload.handled_by != "Unassigned" else None,
        )
        latency_ms = round((time.perf_counter() - total_start) * 1000, 2)
        ws_payload: dict[str, Any] = {
            "event": "INCOMING_CALL",
            "status": "NEW_CALLER",
            "found": False,
            "phone_number": normalized_phone,
            "normalized_phone": normalized_phone,
            "direction": payload.direction,
            "handled_by": routed_to or payload.handled_by,
            "routed_to": routed_to,
            "original_rep": original_rep,
            "is_fallback": is_fallback,
            "outcome": "ringing" if routed_to else "missed",
            "call_status": "ringing" if routed_to else "missed",
            "incoming_count": 0,
            "outgoing_count": 0,
            "total_calls": 0,
            "last_handler": None,
            "recent_calls": [],
            "lookup_ms": lookup_result["lookup_ms"],
            "latency_ms": latency_ms,
            "called_at": called_at.isoformat(),
        }
        await manager.broadcast(ws_payload)
        return ws_payload

    routed_to, original_rep, is_fallback = choose_target_rep(db, lookup_result["assigned_rep"])
    outcome = "ringing" if routed_to else "missed"
    call_status = "ringing" if routed_to else "missed"
    handler_name = routed_to or original_rep or payload.handled_by.strip()

    call_log = CallLog(
        lead_id=lookup_result["lead_id"],
        direction="incoming",
        handled_by=handler_name,
        routed_to=routed_to,
        original_rep=original_rep,
        is_fallback=is_fallback,
        outcome=outcome,
        duration_sec=payload.duration_sec,
        summary=(
            payload.summary
            or (
                f"Fallback incoming call routed from {original_rep} to {routed_to}"
                if is_fallback and routed_to
                else "Incoming call received via CallPulse webhook"
            )
        ),
        status=call_status,
        called_at=called_at,
    )
    db.add(call_log)
    db.commit()
    db.refresh(call_log)

    new_call_dict = serialize_call_log(call_log)
    updated_recent = [new_call_dict, *lookup_result["recent_calls"]][:10]
    incoming_count = lookup_result["incoming_count"] + 1
    total_calls = lookup_result["total_calls"] + 1
    latency_ms = round((time.perf_counter() - total_start) * 1000, 2)

    ws_payload = {
        "event": "INCOMING_CALL",
        "status": "KNOWN_LEAD",
        "found": True,
        "lead_id": lookup_result["lead_id"],
        "call_log_id": call_log.id,
        "phone_number": lookup_result["phone_number"],
        "normalized_phone": lookup_result["normalized_phone"],
        "name": lookup_result["name"],
        "location": lookup_result["location"],
        "father_name": lookup_result["father_name"],
        "mother_name": lookup_result["mother_name"],
        "pipeline": lookup_result["pipeline"],
        "pipeline_notes": lookup_result["pipeline_notes"],
        "assigned_rep": lookup_result["assigned_rep"],
        "lead_status": lookup_result["lead_status"],
        "direction": "incoming",
        "handled_by": call_log.handled_by,
        "routed_to": routed_to,
        "original_rep": original_rep,
        "is_fallback": is_fallback,
        "outcome": outcome,
        "call_status": call_status,
        "incoming_count": incoming_count,
        "outgoing_count": lookup_result["outgoing_count"],
        "total_calls": total_calls,
        "last_handler": lookup_result["last_handler"] or call_log.handled_by,
        "recent_calls": updated_recent,
        "lookup_ms": lookup_result["lookup_ms"],
        "latency_ms": latency_ms,
        "called_at": call_log.called_at.isoformat() if call_log.called_at else called_at.isoformat(),
    }

    await manager.broadcast(ws_payload)
    return ws_payload
