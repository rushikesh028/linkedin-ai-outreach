
import logging

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAIError

from app.config import settings
from app.schemas import (
    ProspectRequest,
    MessageResponse,
    StatusUpdateRequest
)

from app.services.ai_service import generate_connection_message

from app.services.google_sheets_service import (
    check_sheets_connection,
    save_prospect,
    update_prospect_status
)


logger = logging.getLogger("uvicorn.error")


app = FastAPI(
    title=settings.APP_NAME,
    description="AI-powered LinkedIn Outreach Assistant",
    version="1.1.0"
)


# Chrome Extension CORS Configuration
allowed_origins = [
    "http://localhost",
    "http://127.0.0.1"
]

if settings.EXTENSION_ORIGIN:
    allowed_origins.append(settings.EXTENSION_ORIGIN)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"]
)


# --------------------------------
# HOME
# --------------------------------

@app.get("/")
def home():
    return {
        "message": "LinkedIn AI Outreach API is running",
        "version": "1.1.0",
        "docs": "/docs"
    }


# --------------------------------
# HEALTH CHECK
# --------------------------------

@app.get("/health")
def health():
    return {
        "status": "healthy"
    }


# --------------------------------
# GOOGLE SHEETS CONNECTION
# --------------------------------

@app.get("/api/sheets/health")
def sheets_health():

    try:
        return check_sheets_connection()

    except Exception as error:

        logger.exception(
            "Google Sheets connection failed"
        )

        raise HTTPException(
            status_code=503,
            detail=f"Google Sheets connection failed: {error}"
        ) from error


# --------------------------------
# AI MESSAGE GENERATION
# --------------------------------

@app.post(
    "/api/generate-message",
    response_model=MessageResponse
)
def generate_message(prospect: ProspectRequest):

    try:

        # Step 1: Generate AI message
        message = generate_connection_message(prospect)

        # Step 2: Save prospect to Google Sheets
        try:

            save_result = save_prospect(
                prospect,
                message
            )

        except Exception:

            logger.exception(
                "Google Sheets save failed"
            )

            save_result = {
                "saved": False,
                "duplicate": False,
                "prospect_id": None,
                "message": (
                    "AI generated, but Google Sheets "
                    "save failed."
                )
            }

        # Step 3: Return API response
        return MessageResponse(
            message=message,
            prospect_name=prospect.name,
            character_count=len(message),
            saved_to_sheets=save_result["saved"],
            duplicate=save_result["duplicate"],
            prospect_id=save_result["prospect_id"],
            save_message=save_result["message"]
        )

    except OpenAIError as error:

        logger.exception(
            "OpenRouter AI request failed"
        )

        raise HTTPException(
            status_code=503,
            detail=(
                "AI provider request failed. "
                "Check backend terminal."
            )
        ) from error

    except RuntimeError as error:

        logger.exception(
            "Application configuration error"
        )

        raise HTTPException(
            status_code=503,
            detail=str(error)
        ) from error


# --------------------------------
# UPDATE OUTREACH STATUS
# --------------------------------

@app.post("/api/prospects/{prospect_id}/status")
def update_status(
    prospect_id: str,
    request: StatusUpdateRequest
):

    try:

        result = update_prospect_status(
            prospect_id,
            request.status
        )

        return result

    except LookupError as error:

        raise HTTPException(
            status_code=404,
            detail=str(error)
        ) from error

    except Exception as error:

        logger.exception(
            "Outreach status update failed"
        )

        raise HTTPException(
            status_code=503,
            detail="Unable to update outreach status."
        ) from error
