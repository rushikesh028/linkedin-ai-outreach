# Dashboard installation and deployment

This patch adds a web dashboard to the existing LinkedIn AI Outreach FastAPI application.

## What it adds

- A responsive CRM overview inspired by the supplied references.
- KPI cards for total prospects, drafts, pending requests, and accepted connections.
- A status pipeline and latest-prospect activity panel.
- A searchable prospect table with status filters.
- Message preview and copy.
- Inline outreach-status updates saved to Google Sheets.
- A dashboard access-key check for reading prospects and updating their statuses.

The dashboard uses the existing Google Sheets `Prospects` worksheet. It does not create sample lead records.

## 1. Apply the patch to your local repository

Extract the ZIP directly into the root of your existing `linkedin-ai-outreach` folder and allow the files to be replaced.

The patch updates:
- `backend/app/main.py`
- `backend/app/config.py`
- `backend/app/services/google_sheets_service.py`
- `backend/.env.example`

It adds:
- `backend/app/dashboard/index.html`
- `backend/app/dashboard/styles.css`
- `backend/app/dashboard/dashboard.js`

## 2. Generate a dashboard access key

From Windows CMD, run:

```cmd
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Copy the generated value somewhere private. Do not commit it to GitHub.

## 3. Configure Render

In Render → your Web Service → Environment, add:

Key:
```text
DASHBOARD_ACCESS_KEY
```

Value: the random key generated in Step 2.

Your existing Google credentials secret file should remain configured separately at:

```text
/etc/secrets/google-service-account.json
```

Make sure `GOOGLE_CREDENTIALS_FILE` remains set to that exact path.

Save the environment change. Render may trigger a deploy automatically after the code is pushed; otherwise use Manual Deploy → Deploy latest commit.

## 4. Optional local development

Add the same `DASHBOARD_ACCESS_KEY` value to `backend/.env` for local testing. Do not add a real key to `.env.example`.

Run the backend from the `backend` folder:

```cmd
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open:

```text
http://127.0.0.1:8000/dashboard/
```

## 5. Deploy the code

From Windows CMD, in the repository root:

```cmd
git status
git add backend/app/main.py backend/app/config.py backend/app/services/google_sheets_service.py backend/app/dashboard backend/.env.example
git commit -m "Add LinkedIn outreach CRM dashboard"
git push
```

Render should deploy the new commit.

## 6. Open the dashboard

Open:

```text
https://YOUR-RENDER-SERVICE.onrender.com/dashboard/
```

Enter the dashboard access key from Render. The key is held in session storage for the current browser tab session.

## 7. Verify

- The overview page should show counts calculated from the actual `Prospects` worksheet.
- The table should show the existing sheet rows.
- Search and status filters should work in the browser.
- Changing a status should update the matching Google Sheets row.
- The message preview should display the saved generated message.

If the dashboard says access is not configured, check that `DASHBOARD_ACCESS_KEY` exists in Render Environment and redeploy/restart the service.

## Security note

The dashboard key protects the prospect-list and status-update endpoints added by this patch. The existing `/api/generate-message` endpoint remains a separate public API endpoint in the current project. Before using this service for sensitive or high-volume production outreach, add authentication and rate limiting to that endpoint as well.
