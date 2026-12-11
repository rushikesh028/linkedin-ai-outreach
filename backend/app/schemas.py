
from typing import Literal
from pydantic import BaseModel, Field


class ProspectRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    company: str = Field(min_length=2, max_length=150)
    designation: str = ""
    industry: str = ""
    location: str = ""
    linkedin_url: str = ""
    context: str = ""
    tone: str = "professional"
    objective: str = "Build a professional business connection"


class MessageResponse(BaseModel):
    message: str
    prospect_name: str
    character_count: int
    saved_to_sheets: bool = False
    duplicate: bool = False
    prospect_id: str | None = None
    save_message: str = ""


class StatusUpdateRequest(BaseModel):
    status: Literal[
        "Draft",
        "Pending",
        "Accepted",
        "Declined",
        "Follow-up"
    ]
