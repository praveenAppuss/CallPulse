# CallPulse

**Real-Time Incoming Call Pop-Up & Sales Call Intelligence System**

CallPulse is a high-velocity sales call intelligence platform designed to surface real-time caller identity, CRM context, interaction history, and live call telemetry the instant a call arrives.

## Tech Stack

- **Backend**: Python, FastAPI, WebSockets
- **Database**: PostgreSQL 16 (SQLAlchemy 2.x + `psycopg`)
- **Validation & Config**: Pydantic v2 & `pydantic-settings`
- **Frontend**: HTML5, Tailwind CSS, Vanilla JavaScript (served directly by FastAPI)

## Status

Foundation setup is tracked on stage branches (`stage-1/foundation` and onward). See `PROJECT_SPEC.md` on the stage branch for full architecture, database schema, and UI design guidelines.
