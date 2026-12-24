"""User listing and sales rep availability management endpoints."""

from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.utils.security import hash_password
from app.websocket import manager

router = APIRouter(prefix="/api/users", tags=["users"])

AvailabilityStatus = Literal["available", "on_leave", "busy"]
UserRole = Literal["admin", "rep"]


class AvailabilityUpdate(BaseModel):
    """Payload for toggling a sales rep's availability status."""

    availability: AvailabilityStatus


class CreateUserRequest(BaseModel):
    """Payload for Admin creating a new sales rep account."""

    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=5, max_length=180)
    password: str = Field(..., min_length=6, max_length=128)
    role: UserRole = "rep"
    availability: AvailabilityStatus = "available"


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


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_user(
    payload: CreateUserRequest,
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    """Create a new sales rep account with hashed password and duplicate email check."""
    normalized_email = payload.email.strip().lower()
    if "@" not in normalized_email or "." not in normalized_email.split("@", 1)[-1]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a valid email address.",
        )

    existing = db.execute(
        select(User).where(User.email == normalized_email)
    ).scalar_one_or_none()
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"An account with email {normalized_email} already exists.",
        )

    user = User(
        name=payload.name.strip(),
        email=normalized_email,
        password_hash=hash_password(payload.password),
        role=payload.role,
        availability=payload.availability,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    serialized = serialize_user(user)
    await manager.broadcast(
        {
            "event": "USERS_UPDATED",
            "action": "created",
            "user": serialized,
        }
    )
    return serialized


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
