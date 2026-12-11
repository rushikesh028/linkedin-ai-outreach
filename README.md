# LinkedIn AI Outreach

An AI-powered LinkedIn networking assistant built with **Python, FastAPI, OpenRouter AI, Google Sheets, and a Chrome Extension**.

Generate personalized LinkedIn connection messages using prospect information, save prospect records automatically to Google Sheets, and manage local outreach drafts through a lightweight Chrome Extension.

## Screenshots

### Prospect Information Form

Enter prospect details and select the preferred message tone.

![Prospect Information Form](docs/images/extension-prospect-form.png)

### AI Generated Message

Generate, review, edit, and copy personalized connection messages.

![AI Generated Message](docs/images/extension-generated-message.png)

## System Architecture

![LinkedIn AI Outreach Architecture](docs/images/architecture.png)

## Features

- **AI Message Generation:** Generate personalized networking messages using OpenRouter.
- **Chrome Extension:** Access the outreach assistant directly from Chrome.
- **Prospect Information:** Store name, company, designation, industry, location, LinkedIn URL, and additional context.
- **Multiple Message Tones:** Choose conversational, professional, or friendly messaging.
- **Google Sheets Integration:** Automatically save generated prospect records.
- **Duplicate Detection:** Identify existing prospects and refresh their generated messages.
- **Outreach Status API:** Update prospect status, including Draft, Pending, Accepted, Declined, and Follow-up.
- **Local Draft History:** Save generated messages using Chrome Storage.
- **Character Counter:** Keep generated connection notes within the 250-character limit.
- **Copy to Clipboard:** Copy messages for manual use on LinkedIn.

## Technology Stack

| Component | Technology |
|---|---|
| Backend | Python, FastAPI |
| AI Integration | OpenRouter API |
| AI Model | Meta Muse Ember 1.1 Free |
| API Client | OpenAI Python SDK |
| Frontend | HTML, CSS, JavaScript |
| Browser Extension | Chrome Manifest V3 |
| Database / CRM Storage | Google Sheets |
| Authentication | Google Service Account |
| API Documentation | Swagger UI |

Node.js is not required.

## Project Structure

```text
linkedin-ai-outreach/
│
├── backend/
│   ├── app/
│   │   ├── services/
│   │   │   ├── ai_service.py
│   │   │   └── google_sheets_service.py
│   │   │
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── main.py
│   │   └── schemas.py
│   │
│   ├── credentials/
│   │   └── google-service-account.json
│   │
│   ├── .env.example
│   ├── requirements.txt
│   └── test_google_sheets.py
│
├── extension/
│   ├── manifest.json
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
│
├── docs/
│   └── images/
│       ├── extension-prospect-form.png
│       ├── extension-generated-message.png
│       └── architecture.png
│
├── .gitignore
└── README.md
```

## Requirements

Before installation, make sure you have:

- Python 3.10 or later
- Google Chrome
- A Google account
- An OpenRouter API key
- A Google Cloud service account with Google Sheets API access

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/rushikesh028/linkedin-ai-outreach.git
```

Navigate into the project:

```bash
cd linkedin-ai-outreach
```

### 2. Create a Python Virtual Environment

Open CMD or a terminal inside the project.

```bash
cd backend
python -m venv .venv
```

Activate the virtual environment on Windows CMD:

```cmd
.venv\Scripts\activate
```

For Linux or macOS:

```bash
source .venv/bin/activate
```

### 3. Install Dependencies

```bash
python -m pip install -r requirements.txt
```

### 4. Configure OpenRouter AI

Create an account at [OpenRouter](https://openrouter.ai/) and generate an API key.

Create your environment file:

**Windows CMD:**

```cmd
copy .env.example .env
```

Open the `.env` file:

```cmd
notepad .env
```

Add your configuration:

```env
APP_NAME=LinkedIn AI Outreach
APP_ENV=development

OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=meta/muse-ember-1.1:free

EXTENSION_ORIGIN=chrome-extension://YOUR_EXTENSION_ID

GOOGLE_SHEETS_ID=your_google_spreadsheet_id
GOOGLE_CREDENTIALS_FILE=credentials/google-service-account.json
```

Replace the placeholder values with your own credentials.

Never upload your actual `.env` file or Google service-account JSON key to GitHub.

### 5. Configure Google Sheets

The project uses Google Sheets to store prospect information and generated messages.

Follow these steps:

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create a Google Cloud project.
3. Enable the Google Sheets API.
4. Create a service account.
5. Generate and download its JSON key.
6. Place the downloaded file inside:

```text
backend/credentials/google-service-account.json
```

7. Create a Google Spreadsheet.
8. Share the spreadsheet with your service-account email address and give it Editor access.
9. Copy the spreadsheet ID from its URL.
10. Add the spreadsheet ID to `GOOGLE_SHEETS_ID` in `.env`.

The application creates a worksheet named `Prospects` and initializes its expected column headers when needed.

### 6. Start the FastAPI Backend

Make sure you are inside the `backend` directory and your virtual environment is activated.

Run:

```cmd
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

The backend should now be running.

Open these URLs:

- API Home: http://127.0.0.1:8000/
- Health Check: http://127.0.0.1:8000/health
- Swagger Documentation: http://127.0.0.1:8000/docs
- Google Sheets Health: http://127.0.0.1:8000/api/sheets/health

Keep this terminal running while using the extension.

### 7. Install the Chrome Extension

1. Open Google Chrome.
2. Visit `chrome://extensions`.
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select the project's `extension` folder.
6. Pin LinkedIn AI Outreach to the Chrome toolbar.

### 8. Configure Extension CORS

After loading the extension:

1. Open `chrome://extensions`.
2. Find LinkedIn AI Outreach.
3. Copy its Extension ID.
4. Open `backend/.env`.
5. Set the extension origin:

```env
EXTENSION_ORIGIN=chrome-extension://YOUR_EXTENSION_ID
```

Replace `YOUR_EXTENSION_ID` with the actual ID shown in Chrome.

Restart the FastAPI server after changing `.env`.

## How to Use

1. Start the FastAPI backend.
2. Open a LinkedIn profile in Chrome.
3. Click the LinkedIn AI Outreach extension.
4. Enter or verify the prospect's details.
5. Select the desired message tone.
6. Click **Generate AI Message**.
7. Review and edit the generated message.
8. Copy the message and manually submit your connection request on LinkedIn.
9. Use **Save locally** to store the draft in Chrome.
10. Check Google Sheets for the saved prospect record.

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | API information |
| GET | `/health` | Backend health check |
| GET | `/api/sheets/health` | Google Sheets connection check |
| POST | `/api/generate-message` | Generate and save a prospect message |
| POST | `/api/prospects/{prospect_id}/status` | Update outreach status |

### Example: Generate a Message

**POST** `/api/generate-message`

Request body:

```json
{
  "name": "Vishal Nalawade",
  "company": "Die & Mould Solutions",
  "designation": "Company Owner",
  "industry": "Manufacturing",
  "location": "Mumbai",
  "linkedin_url": "https://www.linkedin.com/in/example/",
  "context": "User-provided context about the prospect.",
  "tone": "conversational",
  "objective": "Build a professional business connection"
}
```

The response includes the generated message, character count, prospect ID, and Google Sheets save result.

### Example: Update Outreach Status

**POST** `/api/prospects/{prospect_id}/status`

Request body:

```json
{
  "status": "Pending"
}
```

Supported statuses:

- Draft
- Pending
- Accepted
- Declined
- Follow-up

The status API updates the corresponding Google Sheets record. This endpoint is available through the backend API; the published Chrome popup does not currently include the status-update controls.

## Troubleshooting

**OpenRouter API error or 503 response**

- Verify `OPENROUTER_API_KEY`.
- Check that the configured model is available to your OpenRouter account.
- Restart the backend after editing `.env`.

**Google Sheets permission error**

- Verify that Google Sheets API is enabled.
- Confirm the spreadsheet is shared with the service-account email.
- Make sure the service account has Editor access.

**Google credentials file not found**

Check that the JSON file is located at:

```text
backend/credentials/google-service-account.json
```

**Connection refused**

Make sure FastAPI is running at:

```text
http://127.0.0.1:8000
```

**CORS error**

Verify that `EXTENSION_ORIGIN` matches your installed Chrome extension ID exactly. Restart the backend after changing it.

## LinkedIn Platform Limitations

This project is an AI-assisted message drafting and prospect-management tool.

It does not scrape LinkedIn profiles, automatically send connection requests, or bypass LinkedIn controls.

The active LinkedIn profile URL may be prefilled in the extension, but prospect details must be entered or verified by the user. Connection requests must be reviewed and submitted manually.

Any future LinkedIn API integration must use approved API access, authorized permissions, and comply with LinkedIn's platform terms.

## Future Improvements

- Automated backend testing
- Persistent database integration
- User authentication and role-based access
- Improved outreach analytics and reporting
- Backend deployment with HTTPS
- Enhanced prospect search and management
- Authorized LinkedIn API integrations, subject to approval

## Author

**Rushikesh Asawale**

GitHub: [rushikesh028](https://github.com/rushikesh028)

Project Repository: [LinkedIn AI Outreach](https://github.com/rushikesh028/linkedin-ai-outreach)

---

Built with Python, FastAPI, OpenRouter AI, Google Sheets, and Chrome Extensions.