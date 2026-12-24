"""Telephony-agnostic incoming call webhook with real-time WebSocket broadcast."""

import time
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CallLog
from app.schemas import IncomingCallPayload
from app.services.lookup import lookup_lead_by_phone, serialize_call_log
from app.utils.phone import normalize_indian_phone
from app.websocket import manager

router = APIRouter(prefix="/api", tags=["webhook"])


@router.post("/incoming-call")
async def handle_incoming_call(
    payload: IncomingCallPayload,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Process an incoming call webhook, log it if matched, and push live pop-up event.

    - Existing leads return enriched profile details, ``incoming_count``, ``outgoing_count``,
      ``last_handler``, ``recent_calls``, ``lookup_ms``, and ``latency_ms``.
    - Unknown callers return ``status: "NEW_CALLER"`` with normalized phone and latency metrics.
    """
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
        latency_ms = round((time.perf_counter() - total_start) * 1000, 2)
        ws_payload: dict[str, Any] = {
            "event": "INCOMING_CALL",
            "status": "NEW_CALLER",
            "found": False,
            "phone_number": normalized_phone,
            "normalized_phone": normalized_phone,
            "direction": payload.direction,
            "handled_by": payload.handled_by,
            "call_status": payload.status,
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

    # Persist the incoming call event for known leads
    call_log = CallLog(
        lead_id=lookup_result["lead_id"],
        direction="incoming",
        handled_by=payload.handled_by.strip(),
        duration_sec=payload.duration_sec,
        summary=payload.summary or "Incoming call received via CallPulse webhook",
        status=payload.status,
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
        "call_status": call_log.status,
        "incoming_count": incoming_count,
        "outgoing_count": lookup_result["outgoing_count"],
        "total_calls": total_calls,
        "last_handler": call_log.handled_by,
        "recent_calls": updated_recent,
        "lookup_ms": lookup_result["lookup_ms"],
        "latency_ms": latency_ms,
        "called_at": call_log.called_at.isoformat() if call_log.called_at else called_at.isoformat(),
    }

    await manager.broadcast(ws_payload)
    return ws_payload
