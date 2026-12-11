# LinkedIn AI Outreach

A local AI-assisted LinkedIn networking helper. It generates personalized connection notes from prospect details supplied by the user and provides a Chrome extension to review, edit, copy, and save drafts.

## Important LinkedIn limitations

This project does **not** scrape LinkedIn profiles, automate connection submissions, or bypass LinkedIn controls. The extension reads the active tab URL only when the user opens it, and the user enters or verifies prospect details. The user must manually review and submit any connection request.

LinkedIn API access is separately governed by LinkedIn's products, scopes, partner approval, and platform terms. This starter does not claim access to invitations or arbitrary member profiles.

## Requirements

- Python 3.10+
- Google Chrome
- An OpenAI API key

Node.js is not required.

## 1. Backend setup

```bash
cd backend
python -m venv .venv
```

Activate the environment:

**Windows PowerShell**
```powershell
.venv\Scripts\Activate.ps1
```

**Windows CMD**
```cmd
.venv\Scripts\activate.bat
```

**Linux / WSL / macOS**
```bash
source .venv/bin/activate
```

Install packages and configure environment:

```bash
pip install -r requirements.txt
cp .env.example .env
```

On Windows, copy `.env.example` to `.env` manually if `cp` is unavailable. Edit `.env` and set `OPENAI_API_KEY`.

Run the API from the `backend` directory:

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open:
- http://127.0.0.1:8000/health
- http://127.0.0.1:8000/docs

Test `POST /api/generate-message` with:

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

## 2. Load the Chrome extension

1. Open `chrome://extensions`.
2. Enable **Developer mode**.
3. Select **Load unpacked**.
4. Choose this project's `extension` directory.
5. Pin the extension to the Chrome toolbar.
6. Open a LinkedIn profile and click the extension.
7. Enter prospect details, generate a draft, review it, and copy it into LinkedIn yourself.

The extension calls `http://127.0.0.1:8000`. Keep the backend running while using it.

## 3. CORS configuration

After loading the extension, copy its ID from `chrome://extensions`. Put the exact origin in `backend/.env`:

```env
EXTENSION_ORIGIN=chrome-extension://YOUR_REAL_EXTENSION_ID
```

Restart FastAPI after changing `.env`. The API allows localhost origins for local Swagger testing and the configured extension origin.

## 4. Troubleshooting

- **503 / API key error:** Check `OPENAI_API_KEY` in `backend/.env`, then restart FastAPI.
- **Connection refused:** Start the backend and confirm it is listening on port 8000.
- **CORS error:** Confirm `EXTENSION_ORIGIN` matches the extension ID exactly, then restart the backend.
- **Invalid API model:** Set `OPENAI_MODEL` to a model available to your API account.
- **Clipboard issue:** Select and copy the generated text manually.

## Current scope

- FastAPI health endpoint
- AI connection-note generation
- Input validation
- Chrome extension popup
- Active LinkedIn profile URL prefill (URL only)
- Editable message, character counter, clipboard copy
- Local draft history using Chrome Storage

## Next development milestones

1. Google Sheets import/export and outreach status tracking
2. Persistent database and history
3. User authentication and API rate limiting
4. Optional LinkedIn OAuth for API products/scopes actually approved for the app
5. Deployment with HTTPS and secrets management
