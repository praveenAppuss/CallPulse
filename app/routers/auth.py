"""Lightweight demo authentication router for the React login flow."""

import secrets
from datetime import datetime, timezone

from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/auth", tags=["auth"])


class DemoLoginRequest(BaseModel):
    """Credentials payload for lightweight demo sign-in."""

    name: str | None = Field(default=None, max_length=120)
    email: str | None = Field(default=None, max_length=180)
    role: str = Field(default="Sales Rep", max_length=64)


class DemoLoginResponse(BaseModel):
    """Demo session token and rep identity returned to the frontend."""

    token: str
    rep_name: str
    email: str
    role: str
    issued_at: str


@router.post("/demo-login", response_model=DemoLoginResponse)
def demo_login(payload: DemoLoginRequest) -> DemoLoginResponse:
    """Issue a lightweight demo session token for a sales rep name or email."""
    raw_name = (payload.name or "").strip()
    raw_email = (payload.email or "").strip()

    if not raw_name and raw_email:
        raw_name = raw_email.split("@", 1)[0].replace(".", " ").replace("_", " ").title()
    if not raw_name:
        raw_name = "Sales Representative"

    if not raw_email:
        slug = raw_name.lower().replace(" ", ".")
        raw_email = f"{slug}@callpulse.demo"

    role = payload.role.strip() or "Sales Rep"
    token = f"cp_demo_{secrets.token_urlsafe(24)}"

    return DemoLoginResponse(
        token=token,
        rep_name=raw_name,
        email=raw_email,
        role=role,
        issued_at=datetime.now(timezone.utc).isoformat(),
    )
