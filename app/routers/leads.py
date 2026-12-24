"""Leads and analytics REST API endpoints."""

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import CallLog, Lead
from app.schemas import CallLogCreate, LeadCreate, LeadUpdate
from app.services.lookup import serialize_call_log
from app.utils.phone import normalize_phone
from app.websocket import manager

router = APIRouter(prefix="/api", tags=["leads"])


@router.get("/leads")
def list_leads(
    pipeline: str | None = Query(default=None, description="Filter by pipeline name"),
    search: str | None = Query(default=None, description="Search by name, phone, location, or rep"),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """List leads with optional pipeline and text search filters plus call counts."""
    filters = []
    if pipeline and pipeline.strip().lower() != "all":
        filters.append(Lead.pipeline == pipeline.strip())

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        filters.append(
            or_(
                Lead.name.ilike(pattern),
                Lead.phone_number.ilike(pattern),
                Lead.location.ilike(pattern),
                Lead.assigned_rep.ilike(pattern),
                Lead.pipeline_notes.ilike(pattern),
            )
        )

    total = db.execute(select(func.count(Lead.id)).where(*filters)).scalar_one()

    leads = (
        db.execute(
            select(Lead)
            .where(*filters)
            .order_by(Lead.created_at.desc(), Lead.id.desc())
            .offset(offset)
            .limit(limit)
        )
        .scalars()
        .all()
    )

    lead_ids = [lead.id for lead in leads]
    call_stats: dict[int, tuple[int, int, int]] = {}
    if lead_ids:
        rows = db.execute(
            select(
                CallLog.lead_id,
                func.coalesce(
                    func.sum(case((CallLog.direction == "incoming", 1), else_=0)), 0
                ).label("incoming_count"),
                func.coalesce(
                    func.sum(case((CallLog.direction == "outgoing", 1), else_=0)), 0
                ).label("outgoing_count"),
                func.count(CallLog.id).label("total_calls"),
            )
            .where(CallLog.lead_id.in_(lead_ids))
            .group_by(CallLog.lead_id)
        ).all()
        for row in rows:
            call_stats[row.lead_id] = (
                int(row.incoming_count or 0),
                int(row.outgoing_count or 0),
                int(row.total_calls or 0),
            )

    items = []
    for lead in leads:
        inc, out, tot = call_stats.get(lead.id, (0, 0, 0))
        items.append(
            {
                "id": lead.id,
                "phone_number": lead.phone_number,
                "name": lead.name,
                "location": lead.location,
                "father_name": lead.father_name,
                "mother_name": lead.mother_name,
                "pipeline": lead.pipeline,
                "pipeline_notes": lead.pipeline_notes,
                "assigned_rep": lead.assigned_rep,
                "status": lead.status,
                "created_at": lead.created_at.isoformat() if lead.created_at else None,
                "incoming_count": inc,
                "outgoing_count": out,
                "total_calls": tot,
            }
        )

    return {
        "total": int(total),
        "limit": limit,
        "offset": offset,
        "items": items,
    }


@router.get("/leads/{lead_id}")
def get_lead_detail(lead_id: int, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Return a single lead with full chronological call timeline and metrics."""
    lead = db.execute(select(Lead).where(Lead.id == lead_id)).scalar_one_or_none()
    if lead is None:
        raise HTTPException(status_code=404, detail=f"Lead {lead_id} not found")

    calls = (
        db.execute(
            select(CallLog)
            .where(CallLog.lead_id == lead.id)
            .order_by(CallLog.called_at.desc(), CallLog.id.desc())
        )
        .scalars()
        .all()
    )

    incoming_count = sum(1 for c in calls if c.direction == "incoming")
    outgoing_count = sum(1 for c in calls if c.direction == "outgoing")
    last_handler = calls[0].handled_by if calls else None

    return {
        "id": lead.id,
        "phone_number": lead.phone_number,
        "name": lead.name,
        "location": lead.location,
        "father_name": lead.father_name,
        "mother_name": lead.mother_name,
        "pipeline": lead.pipeline,
        "pipeline_notes": lead.pipeline_notes,
        "assigned_rep": lead.assigned_rep,
        "status": lead.status,
        "created_at": lead.created_at.isoformat() if lead.created_at else None,
        "incoming_count": incoming_count,
        "outgoing_count": outgoing_count,
        "total_calls": len(calls),
        "last_handler": last_handler,
        "call_logs": [serialize_call_log(c) for c in calls],
    }


@router.get("/stats")
def get_dashboard_stats(
    assigned_rep: str | None = Query(default=None, description="Scope metrics to this sales rep"),
    role: str | None = Query(default=None, description="Viewer role: admin or rep"),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Return dashboard KPIs globally (admin) or strictly scoped to a sales rep."""
    is_rep_scoped = (role or "").strip().lower() == "rep" and bool(
        assigned_rep and assigned_rep.strip()
    )
    rep_name = assigned_rep.strip() if is_rep_scoped else None

    lead_filters = []
    call_filters = []

    if rep_name:
        lead_filters.append(Lead.assigned_rep.ilike(rep_name))
        call_filters.append(
            or_(
                CallLog.handled_by.ilike(rep_name),
                CallLog.routed_to.ilike(rep_name),
            )
        )

    total_leads = int(db.execute(select(func.count(Lead.id)).where(*lead_filters)).scalar_one())

    call_totals = db.execute(
        select(
            func.count(CallLog.id).label("total_calls"),
            func.coalesce(
                func.sum(case((CallLog.direction == "incoming", 1), else_=0)), 0
            ).label("incoming_calls"),
            func.coalesce(
                func.sum(case((CallLog.direction == "outgoing", 1), else_=0)), 0
            ).label("outgoing_calls"),
            func.coalesce(
                func.sum(case((CallLog.is_fallback.is_(True), 1), else_=0)), 0
            ).label("fallback_calls"),
            func.coalesce(func.avg(CallLog.duration_sec), 0).label("avg_duration_sec"),
        ).where(*call_filters)
    ).one()

    pipeline_rows = db.execute(
        select(Lead.pipeline, func.count(Lead.id).label("count"))
        .where(*lead_filters)
        .group_by(Lead.pipeline)
        .order_by(func.count(Lead.id).desc())
    ).all()

    status_rows = db.execute(
        select(Lead.status, func.count(Lead.id).label("count"))
        .where(*lead_filters)
        .group_by(Lead.status)
        .order_by(func.count(Lead.id).desc())
    ).all()

    total_call_count = int(call_totals.total_calls or 0)

    return {
        "scope": "rep" if is_rep_scoped else "admin",
        "assigned_rep": rep_name,
        "total_leads": total_leads,
        "total_calls": total_call_count,
        "total_call_logs": total_call_count,
        "incoming_calls": int(call_totals.incoming_calls or 0),
        "outgoing_calls": int(call_totals.outgoing_calls or 0),
        "fallback_calls": int(call_totals.fallback_calls or 0),
        "avg_duration_sec": round(float(call_totals.avg_duration_sec or 0), 1),
        "by_pipeline": {row.pipeline: int(row.count) for row in pipeline_rows},
        "by_status": {row.status: int(row.count) for row in status_rows},
        "active_ws_clients": manager.active_count,
    }


@router.post("/leads", status_code=status.HTTP_201_CREATED)
async def create_lead(payload: LeadCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Create a new lead with normalized E.164 phone number and broadcast LEAD_UPDATED."""
    try:
        normalized_phone = normalize_phone(payload.phone_number)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    existing = db.execute(
        select(Lead).where(Lead.phone_number == normalized_phone)
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Lead with phone number {normalized_phone} already exists.",
        )

    lead = Lead(
        phone_number=normalized_phone,
        name=payload.name.strip(),
        location=payload.location,
        father_name=payload.father_name,
        mother_name=payload.mother_name,
        pipeline=payload.pipeline,
        pipeline_notes=payload.pipeline_notes,
        assigned_rep=payload.assigned_rep,
        status=payload.status,
    )
    db.add(lead)
    db.commit()
    db.refresh(lead)

    serialized = {
        "id": lead.id,
        "phone_number": lead.phone_number,
        "name": lead.name,
        "location": lead.location,
        "father_name": lead.father_name,
        "mother_name": lead.mother_name,
        "pipeline": lead.pipeline,
        "pipeline_notes": lead.pipeline_notes,
        "assigned_rep": lead.assigned_rep,
        "status": lead.status,
        "created_at": lead.created_at.isoformat() if lead.created_at else None,
        "incoming_count": 0,
        "outgoing_count": 0,
        "total_calls": 0,
    }
    await manager.broadcast({"event": "LEAD_UPDATED", "action": "created", "lead": serialized})
    return serialized


@router.post("/calls", status_code=status.HTTP_201_CREATED)
def create_call_log(payload: CallLogCreate, db: Session = Depends(get_db)) -> dict[str, Any]:
    """Log an incoming or outgoing call against an existing lead."""
    lead = db.execute(select(Lead).where(Lead.id == payload.lead_id)).scalar_one_or_none()
    if lead is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lead {payload.lead_id} not found.",
        )

    call_log = CallLog(
        lead_id=lead.id,
        direction=payload.direction,
        handled_by=payload.handled_by.strip(),
        duration_sec=payload.duration_sec,
        summary=payload.summary,
        status=payload.status,
    )
    if payload.called_at is not None:
        call_log.called_at = payload.called_at

    db.add(call_log)
    db.commit()
    db.refresh(call_log)

    return serialize_call_log(call_log)


@router.patch("/leads/{lead_id}")
async def update_lead(
    lead_id: int,
    payload: LeadUpdate,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Partially update a lead (used by Admin to edit details or reassign reps)."""
    lead = db.execute(select(Lead).where(Lead.id == lead_id)).scalar_one_or_none()
    if lead is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lead {lead_id} not found.",
        )

    update_data = payload.model_dump(exclude_unset=True)
    if "phone_number" in update_data and update_data["phone_number"] is not None:
        try:
            normalized_phone = normalize_phone(update_data["phone_number"])
        except ValueError as exc:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=str(exc),
            ) from exc
        conflict = db.execute(
            select(Lead).where(Lead.phone_number == normalized_phone, Lead.id != lead.id)
        ).scalar_one_or_none()
        if conflict is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Another lead already uses {normalized_phone}.",
            )
        update_data["phone_number"] = normalized_phone

    for field, value in update_data.items():
        if isinstance(value, str):
            setattr(lead, field, value.strip())
        else:
            setattr(lead, field, value)

    db.commit()
    db.refresh(lead)

    counts = db.execute(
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

    serialized = {
        "id": lead.id,
        "phone_number": lead.phone_number,
        "name": lead.name,
        "location": lead.location,
        "father_name": lead.father_name,
        "mother_name": lead.mother_name,
        "pipeline": lead.pipeline,
        "pipeline_notes": lead.pipeline_notes,
        "assigned_rep": lead.assigned_rep,
        "status": lead.status,
        "created_at": lead.created_at.isoformat() if lead.created_at else None,
        "incoming_count": int(counts.incoming_count or 0),
        "outgoing_count": int(counts.outgoing_count or 0),
        "total_calls": int(counts.total_calls or 0),
    }

    await manager.broadcast({"event": "LEAD_UPDATED", "action": "updated", "lead": serialized})
    return serialized


@router.get("/calls")
def list_recent_calls(
    rep: str | None = Query(default=None, description="Filter by sales rep name"),
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Return recent call activity feed enriched with lead metadata."""
    stmt = (
        select(CallLog, Lead)
        .join(Lead, CallLog.lead_id == Lead.id)
        .order_by(CallLog.called_at.desc(), CallLog.id.desc())
        .limit(limit)
    )
    if rep and rep.strip():
        clean_rep = rep.strip()
        stmt = stmt.where(
            or_(
                CallLog.handled_by.ilike(clean_rep),
                CallLog.routed_to.ilike(clean_rep),
                CallLog.original_rep.ilike(clean_rep),
            )
        )

    rows = db.execute(stmt).all()
    items = []
    for call, lead in rows:
        entry = serialize_call_log(call)
        entry["lead_name"] = lead.name
        entry["lead_phone"] = lead.phone_number
        entry["lead_pipeline"] = lead.pipeline
        entry["lead_location"] = lead.location
        items.append(entry)

    return {"total": len(items), "items": items}
