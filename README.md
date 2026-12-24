# CallPulse

**Real-Time Incoming Call Pop-Up & Sales Call Intelligence System**

CallPulse solves the live sales screen-pop problem: the moment a prospect dials in, the backend normalizes the Indian phone number (`+91XXXXXXXXXX`), performs a B-tree indexed PostgreSQL lookup in milliseconds, checks the assigned sales rep's live availability (routing automatically to an available fallback rep if they are on leave or reject the call), and pushes an enriched **Incoming Call Pop-Up** over WebSockets to the sales rep's browser — complete with **Accept / Reject**, a **20-second ring countdown**, and a **live `MM:SS` talk timer**.

---

## Tech Stack

- **Backend:** Python 3.12+, FastAPI, WebSockets, SQLAlchemy 2.x, `psycopg` v3, Pydantic v2
- **Database:** PostgreSQL 16 (unique B-tree indexed `leads.phone_number`, relational `call_logs` & `users`)
- **Frontend:** React 18, Vite 6, Tailwind CSS 3, `lucide-react`, Inter typography
- **Local Dev Container:** Docker Compose (PostgreSQL 16 Alpine)

---

## Key Features & Role Separation

### Fixed Left Sidebar UI (`w-64`, collapsible on mobile)
- **Admin Console (`Praveen MP`):**
  - **Overview** — Company-wide KPIs (`Total Leads`, `Incoming Calls`, `Outgoing Calls`, `Lookup Latency`), live Sales Team Status strip, quick `+ Create Lead`, and recent team call activity.
  - **Leads Directory** — Full searchable directory with color-coded pipeline pills (`Webinar`, `Seminar`, `Meta Ads`, `College Data`) and inline rep reassignment dropdowns.
  - **Call Activity** — Filterable team call log (`All`, `Incoming`, `Outgoing`, `Fallback`, `Answered`, `Missed`).
  - **Sales Team** — Individual cards for all 3 sales reps showing live status, assigned lead count, calls handled, and fallback calls taken.
  - *Clean separation:* The **Test Call Simulator** is intentionally hidden from Admin.

- **Sales Rep Desk (3 Reps):**
  - **My Dashboard** — Strictly role-scoped personal KPIs (`GET /api/stats?role=rep&assigned_rep=...`), live **Available / On Leave** status banner & quick toggle, and recent personal calls.
  - **My Leads** — Enquiries assigned to the rep plus fallback-routed callers.
  - **Call History** — Filterable personal call log.
  - **Test Simulator** — Dedicated tab housing the clearly labeled **`Test Call Simulator (Demo Only)`** so reviewers can simulate client calls without cluttering the dashboard.

### Live Call Lifecycle & Smart Fallback Routing
- **Strict Password Auth:** `POST /api/auth/login` verifies PBKDF2-HMAC-SHA256 password hashes and returns HTTP `401` on invalid credentials.
- **Smart Rep Routing:** `POST /api/incoming-call` checks the lead's assigned rep. If they are `on_leave` or `busy`, it automatically sets `is_fallback = true` and routes to the next `available` rep.
- **Accept / Reject / End Call:**
  - `POST /api/calls/{call_id}/accept` — Marks answered and switches the pop-up to a live **`MM:SS` talk timer**.
  - `POST /api/calls/{call_id}/reject` — Records rejection and immediately falls back to the next available rep who hasn't rejected the call (or marks `missed` if none remain).
  - `POST /api/calls/{call_id}/end` — Persists `duration_sec` to PostgreSQL and broadcasts `CALL_UPDATED` so both Rep and Admin feeds refresh live.
- **Unknown Callers:** Returns `status: "NEW_CALLER"` and displays an amber quick-save form to create the lead and log the call in one click.

---

## Demo Login Credentials

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Admin** | Praveen MP | `admin@callpulse.demo` | `admin123` |
| **Sales Rep** | Ananya Menon | `ananya@callpulse.demo` | `rep123` |
| **Sales Rep** | Sneha Raj | `sneha@callpulse.demo` | `rep123` |
| **Sales Rep** | Karthik Varma | `karthik@callpulse.demo` | `rep123` |

> One-click **Demo Access** buttons are also available on the split-screen login page.

---

## Local Setup

### 1. Start PostgreSQL 16 (Docker)
```bash
cd CallPulse
cp .env.example .env
# Tip: if local port 5432 is occupied, set POSTGRES_PORT=5434 and update DATABASE_URL accordingly
docker compose up -d
```

### 2. Backend (FastAPI)
```bash
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python seed.py          # Idempotently creates tables, 4 users, 25 leads, and 41 call logs
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```
- Swagger API Docs: `http://127.0.0.1:8000/docs`
- WebSocket stream: `ws://127.0.0.1:8000/ws/calls`

### 3. Frontend (React + Vite)
```bash
cd CallPulse/frontend
cp .env.example .env    # Default VITE_API_URL=http://127.0.0.1:8000
npm install
npm run dev
```
- App URL: `http://localhost:5173`

---

## Free Deployment Notes (Neon + Render + Vercel)

1. **Database — Neon (Serverless PostgreSQL):**
   - Create a free Neon Postgres project and copy the SQLAlchemy connection string using `postgresql+psycopg://...`.
2. **Backend — Render (Web Service):**
   - Root directory: `CallPulse`
   - Build command: `pip install -r requirements.txt`
   - Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Set `DATABASE_URL` to your Neon URL and `CORS_ORIGINS` to your Vercel domain.
   - Run `python seed.py` once via Render Shell (or one-off job) to populate demo users & leads.
3. **Frontend — Vercel:**
   - Root directory: `CallPulse/frontend`
   - Build command: `npm run build`, Output directory: `dist`
   - Set `VITE_API_URL` to your Render backend URL (`https://...`). WebSocket protocol (`wss://`) is derived automatically.

---

## Telephony Integration Notes

CallPulse's ingestion webhook is telephony-agnostic. Any provider can trigger the live screen-pop by posting to:

```http
POST /api/incoming-call
Content-Type: application/json

{
  "phone_number": "+91 98470 11201",
  "handled_by": "Unassigned",
  "direction": "incoming",
  "status": "ringing"
}
```

- **Cloud PBX / SIP Providers** (Exotel, Knowlarity, Twilio, Ozonetel): Configure an inbound webhook pointing to `https://<your-api>/api/incoming-call` with the caller number mapped to `phone_number`.
- **Android SIM Listener:** A lightweight companion app listening to `TelephonyCallback` / `READ_PHONE_STATE` can fire the same `POST /api/incoming-call` request whenever a rep's physical SIM rings.
- **Phone Normalization:** Handles `+91`, `0091`, `91-`, leading `0`, spaces, dashes, and raw 10-digit Indian mobile numbers.
