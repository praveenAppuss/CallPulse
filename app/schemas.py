"""Pydantic schemas for CallPulse API requests and responses."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

PipelineType = Literal["Webinar", "Seminar", "Meta Ads", "College Data"]
CallDirection = Literal["incoming", "outgoing"]


class CallLogBase(BaseModel):
    """Shared fields for call log entries."""

    direction: CallDirection
    handled_by: str = Field(..., min_length=1, max_length=120)
    duration_sec: int = Field(default=0, ge=0)
    summary: str | None = None
    status: str = Field(default="completed", min_length=1, max_length=32)


class CallLogCreate(CallLogBase):
    """Payload to record a new call log for an existing lead."""

    lead_id: int
    called_at: datetime | None = None


class CallLogResponse(CallLogBase):
    """Serialized call log returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    lead_id: int
    called_at: datetime


class LeadBase(BaseModel):
    """Shared fields for leads/enquiries."""

    phone_number: str = Field(..., min_length=8, max_length=24)
    name: str = Field(..., min_length=1, max_length=120)
    location: str | None = Field(default=None, max_length=120)
    father_name: str | None = Field(default=None, max_length=120)
    mother_name: str | None = Field(default=None, max_length=120)
    pipeline: PipelineType
    pipeline_notes: str | None = None
    assigned_rep: str | None = Field(default=None, max_length=120)
    status: str = Field(default="New", min_length=1, max_length=32)


class LeadCreate(LeadBase):
    """Payload to create a new lead."""


class LeadUpdate(BaseModel):
    """Partial update payload for an existing lead."""

    name: str | None = Field(default=None, min_length=1, max_length=120)
    phone_number: str | None = Field(default=None, min_length=8, max_length=24)
    location: str | None = Field(default=None, max_length=120)
    father_name: str | None = Field(default=None, max_length=120)
    mother_name: str | None = Field(default=None, max_length=120)
    pipeline: PipelineType | None = None
    pipeline_notes: str | None = None
    assigned_rep: str | None = Field(default=None, max_length=120)
    status: str | None = Field(default=None, min_length=1, max_length=32)


class LeadResponse(LeadBase):
    """Serialized lead returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class LeadDetailResponse(LeadResponse):
    """Lead serialized with its associated call logs."""

    call_logs: list[CallLogResponse] = Field(default_factory=list)


class LookupResponse(BaseModel):
    """Response payload for caller ID / phone lookup."""

    found: bool
    normalized_phone: str
    lead: LeadResponse | None = None
    recent_calls: list[CallLogResponse] = Field(default_factory=list)
    total_calls: int = 0


class IncomingCallPayload(BaseModel):
    """Webhook or simulator payload representing an incoming call event."""

    phone_number: str = Field(..., min_length=8, max_length=24)
    handled_by: str = Field(default="Unassigned", min_length=1, max_length=120)
    direction: CallDirection = "incoming"
    status: str = Field(default="ringing", min_length=1, max_length=32)
    duration_sec: int = Field(default=0, ge=0)
    summary: str | None = None
