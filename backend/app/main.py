import logging

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAIError

from app.config import settings
from app.schemas import ProspectRequest, MessageResponse
from app.services.ai_service import generate_connection_message
from app.services.google_sheets_service import check_sheets_connection, save_prospect


logger = logging.getLogger("uvicorn.error")

app = FastAPI(
    title=settings.APP_NAME,
    description="AI-powered LinkedIn Outreach Assistant",
    version="1.3.0",
)

allowed_origins = ["http://localhost", "http://127.0.0.1"]
if settings.EXTENSION_ORIGIN:
    allowed_origins.append(settings.EXTENSION_ORIGIN)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.get("/")
def home():
    return {
        "message": "LinkedIn AI Outreach API is running",
        "version": "1.3.0",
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
            detail="Google Sheets connection failed. Check the backend credentials and spreadsheet permissions.",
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
