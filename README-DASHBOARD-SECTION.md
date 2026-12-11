## Web CRM Dashboard

The FastAPI backend also serves a web-based prospect dashboard at `/dashboard/`.

The dashboard includes:
- Prospect summary cards and a status pipeline.
- Searchable prospect records loaded from the Google Sheets `Prospects` worksheet.
- Latest prospect activity and saved-message previews.
- Outreach status updates synchronized back to Google Sheets.

### Dashboard access

Set a private `DASHBOARD_ACCESS_KEY` environment variable in Render. The dashboard asks for this key before it loads prospect records or allows status updates. Generate a key locally with:

```cmd
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

Do not commit the generated key to GitHub.

For the complete installation and deployment procedure, see `DASHBOARD-SETUP.md`.
