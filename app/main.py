"""CallPulse FastAPI application entry point."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from sqlalchemy.exc import SQLAlchemyError

from app.config import BASE_DIR, settings
from app.models import init_db

logger = logging.getLogger(__name__)

STATIC_DIR = BASE_DIR / "static"
TEMPLATES_DIR = BASE_DIR / "templates"

STATIC_DIR.mkdir(parents=True, exist_ok=True)
TEMPLATES_DIR.mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize database tables safely on application startup."""
    try:
        init_db()
        logger.info("Database schema verified successfully.")
    except SQLAlchemyError as exc:
        logger.warning("Database initialization skipped (connection unavailable): %s", exc)
    yield


app = FastAPI(
    title=settings.app_name,
    description="Real-Time Incoming Call Pop-Up & Sales Call Intelligence System",
    version="0.1.0",
    debug=settings.debug,
    lifespan=lifespan,
)

DEFAULT_DEV_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]
cors_origins = list(dict.fromkeys([*settings.cors_origin_list, *DEFAULT_DEV_ORIGINS]))

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")
templates = Jinja2Templates(directory=str(TEMPLATES_DIR))


@app.get("/health", tags=["system"])
async def health_check() -> dict[str, str]:
    """Liveness probe endpoint for monitoring and local verification."""
    return {
        "status": "ok",
        "service": settings.app_name,
        "environment": settings.app_env,
        "version": app.version,
    }
