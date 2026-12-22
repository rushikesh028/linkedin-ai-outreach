from datetime import datetime
from pathlib import Path
from uuid import uuid4

import gspread

from app.config import settings


HEADERS = [
    "Prospect ID",
    "Full Name",
    "Company",
    "Designation",
    "Industry",
    "Location",
    "LinkedIn URL",
    "Additional Context",
    "Generated Message",
    "Message Tone",
    "Outreach Status",
    "Date Generated",
    "Date Sent",
    "Follow-up Date",
    "Notes",
]


def get_worksheet():
    if not settings.GOOGLE_SHEETS_ID:
        raise RuntimeError("Google Spreadsheet ID is missing.")

    credentials_path = Path(settings.GOOGLE_CREDENTIALS_FILE)
    if not credentials_path.is_absolute():
        backend_dir = Path(__file__).resolve().parents[2]
        credentials_path = backend_dir / credentials_path

    if not credentials_path.is_file():
        raise FileNotFoundError(f"Credentials file not found: {credentials_path}")

    client = gspread.service_account(filename=str(credentials_path))
    spreadsheet = client.open_by_key(settings.GOOGLE_SHEETS_ID)

    try:
        worksheet = spreadsheet.worksheet("Prospects")
    except gspread.WorksheetNotFound:
        worksheet = spreadsheet.add_worksheet(
            title="Prospects",
            rows=1000,
            cols=len(HEADERS)
        )

    existing_headers = worksheet.row_values(1)
    if not existing_headers:
        worksheet.update(range_name="A1:O1", values=[HEADERS])
    elif existing_headers[:len(HEADERS)] != HEADERS:
        raise RuntimeError("Column headers do not match the expected CRM structure.")

    return spreadsheet, worksheet


def check_sheets_connection():
    spreadsheet, worksheet = get_worksheet()
    return {
        "connected": True,
        "spreadsheet": spreadsheet.title,
        "spreadsheet_url": spreadsheet.url,
        "worksheet": worksheet.title,
        "columns": len(HEADERS),
        "message": "Google Sheets connection successful"
    }


def list_prospects():
    """Return the Prospects worksheet as normalized CRM records."""
    _, worksheet = get_worksheet()
    rows = worksheet.get_all_values()
    prospects = []

    for row_number, raw_row in enumerate(rows[1:], start=2):
        row = list(raw_row) + [""] * (len(HEADERS) - len(raw_row))
        if not any(str(value).strip() for value in row):
            continue

        prospects.append({
            "row_number": row_number,
            "prospect_id": row[0].strip(),
            "name": row[1].strip(),
            "company": row[2].strip(),
            "designation": row[3].strip(),
            "industry": row[4].strip(),
            "location": row[5].strip(),
            "linkedin_url": row[6].strip(),
            "additional_context": row[7].strip(),
            "generated_message": row[8].strip(),
            "message_tone": row[9].strip(),
            "outreach_status": row[10].strip() or "Draft",
            "date_generated": row[11].strip(),
            "date_sent": row[12].strip(),
            "follow_up_date": row[13].strip(),
            "notes": row[14].strip(),
        })

    return {
        "success": True,
        "count": len(prospects),
        "prospects": prospects
    }


def save_prospect(prospect, message):
    _, worksheet = get_worksheet()
    records = worksheet.get_all_values()

    linkedin_url = prospect.linkedin_url.strip().lower()
    name = prospect.name.strip().lower()
    company = prospect.company.strip().lower()

    for row_number, row in enumerate(records[1:], start=2):
        existing_url = row[6].strip().lower() if len(row) > 6 else ""
        existing_name = row[1].strip().lower() if len(row) > 1 else ""
        existing_company = row[2].strip().lower() if len(row) > 2 else ""

        duplicate = (
            (linkedin_url and existing_url == linkedin_url)
            or (
                not linkedin_url
                and existing_name == name
                and existing_company == company
            )
        )

        if duplicate:
            prospect_id = row[0] if row else ""
            status = row[10] if len(row) > 10 and row[10] else "Draft"
            worksheet.update(
                range_name=f"I{row_number}:L{row_number}",
                values=[[
                    message,
                    prospect.tone,
                    status,
                    datetime.now().astimezone().isoformat(timespec="seconds")
                ]]
            )
            return {
                "saved": True,
                "duplicate": True,
                "prospect_id": prospect_id,
                "message": "Existing prospect updated."
            }

    prospect_id = "LI-" + uuid4().hex[:8].upper()
    generated_at = datetime.now().astimezone().isoformat(timespec="seconds")
    row = [
        prospect_id,
        prospect.name,
        prospect.company,
        prospect.designation,
        prospect.industry,
        prospect.location,
        prospect.linkedin_url,
        prospect.context,
        message,
        prospect.tone,
        "Draft",
        generated_at,
        "",
        "",
        ""
    ]
    worksheet.append_row(row, value_input_option="USER_ENTERED")

    return {
        "saved": True,
        "duplicate": False,
        "prospect_id": prospect_id,
        "message": "New prospect saved successfully."
    }


def update_prospect_status(prospect_id, new_status):
    _, worksheet = get_worksheet()
    prospect_ids = worksheet.col_values(1)

    try:
        row_number = prospect_ids.index(prospect_id) + 1
    except ValueError as error:
        raise LookupError(f"Prospect ID {prospect_id} was not found.") from error

    worksheet.update_cell(row_number, 11, new_status)

    if new_status == "Pending":
        existing_date = worksheet.cell(row_number, 13).value
        if not existing_date:
            worksheet.update_cell(
                row_number,
                13,
                datetime.now().astimezone().isoformat(timespec="seconds")
            )

    return {
        "success": True,
        "prospect_id": prospect_id,
        "status": new_status,
        "message": "Outreach status updated successfully."
    }
