from pathlib import Path
from typing import List
from pydantic_settings import BaseSettings, SettingsConfigDict

_BACKEND_ENV_FILE = str(Path(__file__).resolve().parents[2] / ".env")


class Settings(BaseSettings):
    PROJECT_NAME: str = "KADY Recommender Backend"
    API_V1_STR: str = "/api/v1"
    
    # MongoDB Config
    MONGODB_URI: str = "mongodb://127.0.0.1:27017"
    MONGODB_DB_NAME: str = "ncf_recommender_db"

    # Security / JWT Config
    SECRET_KEY: str = "ncf_sports_recommender_secret_key_change_in_prod"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 10080

    # SMTP Email Config (Gmail TLS)
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_EMAIL: str = ""
    SMTP_APP_PASSWORD: str = ""

    # Google OAuth 2.0 Config
    GOOGLE_CLIENT_ID: str = ""

    # CORS Config (comma-separated origins, or "*" to allow all)
    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"

    @property
    def cors_origins_list(self) -> List[str]:
        raw = (self.CORS_ORIGINS or "").strip()
        if not raw or raw == "*":
            return ["*"]
        origins = [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
        return origins or ["*"]

    model_config = SettingsConfigDict(
        env_file=_BACKEND_ENV_FILE,
        env_ignore_empty=True,
        extra="ignore"
    )

settings = Settings()
