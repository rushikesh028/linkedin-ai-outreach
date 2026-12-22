from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    APP_NAME: str = "LinkedIn AI Outreach"
    APP_ENV: str = "development"

    # OpenRouter AI
    OPENROUTER_API_KEY: str = ""
    # Automatically routes requests to an available free chat model.
    OPENROUTER_MODEL: str = "openrouter/free"

    # Chrome Extension
    EXTENSION_ORIGIN: str = ""

    # Google Sheets
    GOOGLE_SHEETS_ID: str = ""
    GOOGLE_CREDENTIALS_FILE: str = "credentials/google-service-account.json"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
