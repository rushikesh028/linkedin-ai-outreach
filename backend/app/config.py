from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "LinkedIn AI Outreach"
    APP_ENV: str = "development"

    # OpenRouter AI
    OPENROUTER_API_KEY: str = ""
    OPENROUTER_MODEL: str = "meta/muse-ember-1.1:free"

    # Chrome Extension
    EXTENSION_ORIGIN: str = ""

    # Google Sheets
    GOOGLE_SHEETS_ID: str = ""
    GOOGLE_CREDENTIALS_FILE: str = "credentials/google-service-account.json"

    # Dashboard protection (required to view or update CRM records)
    DASHBOARD_ACCESS_KEY: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
