"""User listing and sales rep availability management endpoints."""

from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.websocket import manager

router = APIRouter(prefix="/api/users", tags=["users"])

AvailabilityStatus = Literal["available", "on_leave", "busy"]


class AvailabilityUpdate(BaseModel):
    """Payload for toggling a sales rep's availability status."""

    availability: AvailabilityStatus


def serialize_user(user: User) -> dict[str, Any]:
    """Serialize a User ORM instance without exposing password_hash."""
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "availability": user.availability,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


@router.get("")
def list_users(
    role: str | None = Query(default=None, description="Filter by role: admin or rep"),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """List CallPulse users with optional role filter."""
    stmt = select(User).order_by(User.id.asc())
    if role and role.strip():
        stmt = stmt.where(User.role == role.strip().lower())
    users = db.execute(stmt).scalars().all()
    return {
        "total": len(users),
        "items": [serialize_user(u) for u in users],
    }


@router.patch("/{user_id}/availability")
async def update_availability(
    user_id: int,
    payload: AvailabilityUpdate,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Update a rep's availability status and broadcast live to connected dashboards."""
    user = db.execute(select(User).where(User.id == user_id)).scalar_one_or_none()
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"User {user_id} not found.",
        )

    user.availability = payload.availability
    db.commit()
    db.refresh(user)

    serialized = serialize_user(user)
    await manager.broadcast(
        {
            "event": "USER_AVAILABILITY_UPDATED",
            "user": serialized,
        }
    )
    return serialized
