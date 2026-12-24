# CallPulse — Project Specification

**Real-Time Incoming Call Pop-Up & Sales Call Intelligence System**

## 1. Overview

CallPulse gives sales teams instant context when an inbound call arrives. A simulated or webhook-triggered incoming call resolves the caller against PostgreSQL, attaches deal and interaction history, pushes a real-time WebSocket event to active agent dashboards, and pops up an actionable call intelligence card.

## 2. Architecture

```mermaid
flowchart LR
    T[Telephony Webhook / Simulator] --> API[FastAPI Backend]
    API --> DB[(PostgreSQL 16)]
    API --> WS[WebSocket Connection Manager]
    WS --> UI[Agent Dashboard UI]
    UI -->|Notes / Dispositions / CRM Updates| API
```

### Tech Stack
- **Backend**: Python 3.12+, FastAPI, WebSockets
- **Database**: PostgreSQL 16 (SQLAlchemy 2.x + `psycopg` v3)
- **Configuration & Validation**: Pydantic v2 + `pydantic-settings`
- **Frontend**: HTML5, Tailwind CSS, Vanilla JavaScript (served directly by FastAPI via `StaticFiles` and `Jinja2Templates`)
- **Containerization**: Docker Compose for local PostgreSQL 16

### Directory Structure
```text
CallPulse/
├── app/
│   ├── __init__.py
│   ├── config.py        # Environment settings loader
│   ├── main.py          # FastAPI entry point, static mount, /health
│   ├── database.py      # SQLAlchemy engine & session management (upcoming)
│   ├── models/          # ORM models (upcoming)
│   ├── schemas/         # Pydantic schemas (upcoming)
│   ├── routers/         # REST & WebSocket routes (upcoming)
│   └── services/        # Business logic & WS manager (upcoming)
├── static/              # CSS, JS, icons, assets
├── templates/           # Jinja2 HTML templates
├── docker-compose.yml
├── requirements.txt
├── .env.example
└── PROJECT_SPEC.md
```

## 3. Planned Database Schema

### `contacts`
- `id` (UUID / BigSerial PK)
- `phone_number` (VARCHAR, unique, indexed, E.164 format)
- `full_name` (VARCHAR)
- `email` (VARCHAR, nullable)
- `company` (VARCHAR, nullable)
- `title` (VARCHAR, nullable)
- `tier` (ENUM/VARCHAR: `vip`, `enterprise`, `standard`, `new`)
- `notes` (TEXT, nullable)
- `created_at`, `updated_at` (TIMESTAMPTZ)

### `deals`
- `id` (PK)
- `contact_id` (FK → `contacts.id`)
- `title` (VARCHAR)
- `stage` (VARCHAR: `lead`, `qualified`, `proposal`, `negotiation`, `closed_won`, `closed_lost`)
- `value_cents` (BIGINT)
- `currency` (CHAR(3), default `USD`)
- `expected_close_date` (DATE, nullable)
- `created_at`, `updated_at` (TIMESTAMPTZ)

### `calls`
- `id` (PK)
- `external_call_id` (VARCHAR, unique, indexed)
- `contact_id` (FK → `contacts.id`, nullable for unknown callers)
- `phone_number` (VARCHAR, indexed)
- `direction` (VARCHAR: `inbound`, `outbound`)
- `status` (VARCHAR: `ringing`, `answered`, `completed`, `missed`, `voicemail`)
- `disposition` (VARCHAR, nullable)
- `duration_seconds` (INTEGER, default `0`)
- `started_at`, `answered_at`, `ended_at` (TIMESTAMPTZ)
- `summary` (TEXT, nullable)

### `call_notes`
- `id` (PK)
- `call_id` (FK → `calls.id`)
- `author` (VARCHAR)
- `content` (TEXT)
- `created_at` (TIMESTAMPTZ)

## 4. API & Real-Time Events (Planned)

- `GET /health` — Service liveness probe (`{"status": "ok", "service": "CallPulse", ...}`)
- `POST /api/calls/incoming` — Trigger or ingest an incoming call event and broadcast via WebSocket
- `POST /api/calls/{call_id}/answer` — Mark call answered
- `POST /api/calls/{call_id}/end` — End call with duration and disposition
- `GET /api/calls` — Paginated recent call log
- `GET /api/contacts` / `POST /api/contacts` — Contact directory & lookup
- `POST /api/calls/{call_id}/notes` — Attach live call notes
- `WS /ws/calls` — Real-time event stream (`call.incoming`, `call.answered`, `call.ended`, `note.added`)

## 5. UI Design System & Theme

Premium modern SaaS dark UI inspired by Linear and Vercel.

| Token | Hex | Usage |
| :--- | :--- | :--- |
| Deep Obsidian Background | `#090D16` | App canvas / page background |
| Elevated Slate Card | `#111827` | Cards, pop-up panels, modals, sidebars |
| Subtle Border | `#1E293B` | Card outlines, dividers, inputs |
| Electric Indigo (Primary) | `#6366F1` | Primary CTAs, active nav, focus rings |
| Emerald Live Pulse | `#10B981` | Live/connected indicator, answered calls, VIP |
| Amber Warning / New Caller | `#F59E0B` | Unknown/new caller alert, ringing state |
| Typography | `Inter` | Clean sans-serif UI typography with tabular numerals |
