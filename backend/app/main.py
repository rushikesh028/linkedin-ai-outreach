import logging
import secrets
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from openai import OpenAIError

from app.config import settings
from app.schemas import ProspectRequest, MessageResponse, StatusUpdateRequest
from app.services.ai_service import generate_connection_message
from app.services.google_sheets_service import (
    check_sheets_connection,
    list_prospects,
    save_prospect,
    update_prospect_status,
)


logger = logging.getLogger("uvicorn.error")

app = FastAPI(
    title=settings.APP_NAME,
    description="AI-powered LinkedIn Outreach Assistant",
    version="1.2.0",
)

allowed_origins = ["http://localhost", "http://127.0.0.1"]
if settings.EXTENSION_ORIGIN:
    allowed_origins.append(settings.EXTENSION_ORIGIN)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "X-Dashboard-Key"],
)


def require_dashboard_access(x_dashboard_key: str | None) -> None:
    """Protect prospect records and dashboard status updates."""
    expected_key = settings.DASHBOARD_ACCESS_KEY
    if not expected_key:
        raise HTTPException(
            status_code=503,
            detail="Dashboard access is not configured. Add DASHBOARD_ACCESS_KEY in the service environment.",
        )

    if not x_dashboard_key or not secrets.compare_digest(x_dashboard_key, expected_key):
        raise HTTPException(status_code=401, detail="Invalid dashboard access key.")


@app.get("/")
def home():
    return {
        "message": "LinkedIn AI Outreach API is running",
        "version": "1.2.0",
        "dashboard": "/dashboard/",
        "docs": "/docs",
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.get("/api/sheets/health")
def sheets_health():
    try:
        return check_sheets_connection()
    except Exception as error:
        logger.exception("Google Sheets connection failed")
        raise HTTPException(
            status_code=503,
            detail=f"Google Sheets connection failed: {error}",
        ) from error


@app.get("/api/prospects")
def prospects(x_dashboard_key: str | None = Header(default=None)):
    require_dashboard_access(x_dashboard_key)
    try:
        return list_prospects()
    except Exception as error:
        logger.exception("Could not retrieve prospects from Google Sheets")
        raise HTTPException(
            status_code=503,
            detail="Unable to retrieve prospects from Google Sheets.",
        ) from error


@app.post("/api/generate-message", response_model=MessageResponse)
def generate_message(prospect: ProspectRequest):
    try:
        message = generate_connection_message(prospect)

        try:
            save_result = save_prospect(prospect, message)
        except Exception:
            logger.exception("Google Sheets save failed")
            save_result = {
                "saved": False,
                "duplicate": False,
                "prospect_id": None,
                "message": "AI generated, but Google Sheets save failed.",
            }

        return MessageResponse(
            message=message,
            prospect_name=prospect.name,
            character_count=len(message),
            saved_to_sheets=save_result["saved"],
            duplicate=save_result["duplicate"],
            prospect_id=save_result["prospect_id"],
            save_message=save_result["message"],
        )

    except OpenAIError as error:
        logger.exception("OpenRouter AI request failed")
        raise HTTPException(
            status_code=503,
            detail="AI provider request failed. Check the backend logs.",
        ) from error
    except RuntimeError as error:
        logger.exception("Application configuration error")
        raise HTTPException(status_code=503, detail=str(error)) from error


@app.post("/api/prospects/{prospect_id}/status")
def update_status(
    prospect_id: str,
    request: StatusUpdateRequest,
    x_dashboard_key: str | None = Header(default=None),
):
    require_dashboard_access(x_dashboard_key)
    try:
        return update_prospect_status(prospect_id, request.status)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except Exception as error:
        logger.exception("Outreach status update failed")
        raise HTTPException(
            status_code=503,
            detail="Unable to update outreach status.",
        ) from error


dashboard_dir = Path(__file__).resolve().parent / "dashboard"
app.mount(
    "/dashboard",
    StaticFiles(directory=str(dashboard_dir), html=True),
    name="dashboard",
)
