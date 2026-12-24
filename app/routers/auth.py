"""Authentication router with strict email + password login validation."""

import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.utils.security import verify_password

router = APIRouter(prefix="/api/auth", tags=["auth"])


class LoginRequest(BaseModel):
    """Strict email and password login payload."""

    email: str = Field(..., min_length=3, max_length=180)
    password: str = Field(..., min_length=1, max_length=128)


class LoginResponse(BaseModel):
    """Authenticated session payload returned to the React frontend."""

    token: str
    user_id: int
    name: str
    rep_name: str
    email: str
    role: str
    availability: str
    issued_at: str


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> LoginResponse:
    """Validate email and password against PostgreSQL users and return a session token."""
    normalized_email = payload.email.strip().lower()
    user = db.execute(
        select(User).where(User.email == normalized_email)
    ).scalar_one_or_none()

    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    token = f"cp_sess_{secrets.token_urlsafe(24)}"
    return LoginResponse(
        token=token,
        user_id=user.id,
        name=user.name,
        rep_name=user.name,
        email=user.email,
        role=user.role,
        availability=user.availability,
        issued_at=datetime.now(timezone.utc).isoformat(),
    )
