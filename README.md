# CallPulse — Real-Time Sales Call Intelligence System

CallPulse is a full-stack sales call intelligence platform that delivers real-time incoming call screen-pops over WebSockets, instant caller lookup with lead/rep management, live call controls, and automatic fallback routing when sales reps are unavailable or reject a call.

---

## Live Demo & Links

- **Live Frontend (Vercel):** https://callpulse-desk.vercel.app/
- **Backend API (Render):** https://callpulse-pcgh.onrender.com
- **GitHub Repository:** https://github.com/praveenAppuss/CallPulse

> **Note:** The backend runs on Render's free tier, so the first request after a period of inactivity may take ~50 seconds to wake up.

---

## Demo Credentials

| Role | Email | Password | Capabilities |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin@callpulse.demo` | `admin123` | Team overview, Create Lead, Assign Reps, Add Sales Rep, Team Call Activity |
| **Sales Rep** | `ananya@callpulse.demo` | `rep123` | Scoped KPIs, Availability toggle, Test Call Simulator, Incoming Call Screen-Pop |

> Additional seeded sales reps (`sneha@callpulse.demo`, `karthik@callpulse.demo` / `rep123`) are also available for testing multi-rep fallback routing.

---

## Key Features

- **Real-time incoming call pop-ups via WebSockets** with **Accept / Reject** actions, a 20-second ring countdown, and a **live `MM:SS` talk timer**
- **Save unknown callers as leads during an active call** (Full Name, Location, Father's Name, Mother's Name, Pipeline, and Notes) while keeping the talk timer running
- **International phone number normalization** supporting Indian `+91` numbers (10-digit, `0`, `91-`, spaces/dashes) and international E.164 numbers (8–15 digits with country code)
- **Scrollable lead selector in the Test Call Simulator** with a foreign country code picker and pipeline quick-triggers
- **Role-based dashboards (Admin & Sales Rep)** with fixed left sidebar navigation, role-scoped KPIs, live rep availability toggles (`Available` / `On Leave`), automatic fallback routing, inline lead editing (`LEAD_UPDATED` WebSocket sync), and Admin-managed sales rep creation (`POST /api/users`)

---

## Tech Stack

- **Backend:** FastAPI, SQLAlchemy, PostgreSQL (Neon), WebSockets
- **Frontend:** React, Vite, Tailwind CSS
- **Deployment:** Render (API), Vercel (Frontend), Neon (Database)

---

## Local Setup

### 1. Environment Variables

Configure your local environment files from the included examples (do not commit real credentials):

- **Backend (`CallPulse/.env`):**
  - `DATABASE_URL` — PostgreSQL connection string (e.g., `postgresql+psycopg://<user>:<password>@localhost:5432/callpulse`)
  - `CORS_ORIGINS` — Comma-separated allowed frontend origins (e.g., `http://localhost:5173`)
- **Frontend (`CallPulse/frontend/.env`):**
  - `VITE_API_URL` — Backend API base URL (default: `http://127.0.0.1:8000`; `ws://` / `wss://` is derived automatically)

### 2. Backend (FastAPI + PostgreSQL)

```bash
cd CallPulse
cp .env.example .env

# Optional: start local PostgreSQL 16 via Docker
docker compose up -d

# Create and activate virtual environment
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python seed.py
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- Swagger API Docs: `http://127.0.0.1:8000/docs`
- WebSocket Endpoint: `ws://127.0.0.1:8000/ws/calls`

### 3. Frontend (React + Vite)

```bash
cd CallPulse/frontend
cp .env.example .env
npm install
npm run dev
```

- Local Frontend URL: `http://localhost:5173`
