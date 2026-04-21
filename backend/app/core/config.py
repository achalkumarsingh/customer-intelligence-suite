"""
Central configuration using pydantic-settings.
All env vars are validated and typed at startup.
"""

from typing import List, Optional
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # ---- App ----
    APP_NAME: str = "support-intelligence-platform"
    APP_ENV: str = "development"
    DEBUG: bool = True
    SECRET_KEY: str = "change-me"
    API_V1_PREFIX: str = "/api/v1"
    ALLOWED_ORIGINS: str = "*"

    # ---- Database ----
    DB_HOST: str = "localhost"
    DB_PORT: int = 5432
    DB_USER: str = "support_admin"
    DB_PASSWORD: str = "support_secret_2024"
    DB_NAME: str = "support_intelligence"
    DATABASE_URL: str = "postgresql+asyncpg://support_admin:support_secret_2024@localhost:5432/support_intelligence"
    DATABASE_URL_SYNC: str = "postgresql+psycopg2://support_admin:support_secret_2024@localhost:5432/support_intelligence"

    # ---- Redis ----
    REDIS_URL: str = "redis://localhost:6379/0"

    # ---- Celery ----
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"

    # ---- JWT ----
    JWT_SECRET_KEY: str = "change-me"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 24 hours (1 day) for testing/development
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ---- OpenAI (kept for embeddings fallback) ----
    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"
    OPENAI_EMBEDDING_MODEL: str = "text-embedding-3-small"

    # ---- Anthropic ----
    ANTHROPIC_API_KEY: str = ""
    ANTHROPIC_MODEL: str = "claude-haiku-4-5-20251001"

    # ---- Ollama (FREE LOCAL AI) ----
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "mistral"

    # ---- Groq ----
    WHISPER_MODEL_SIZE: str = "base"
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "mixtral-8x7b-32768"

    # ---- Sentry ----
    SENTRY_DSN: Optional[str] = None

    # ---- PII ----
    PII_DETECTION_ENABLED: bool = True
    PII_ENTITIES: str = "PHONE_NUMBER,EMAIL_ADDRESS,CREDIT_CARD"

    # ---- Upload ----
    MAX_UPLOAD_SIZE_MB: int = 50
    UPLOAD_DIR: str = "./uploads"

    # ---- Twilio Voice (mock defaults in dev; override via .env) ----
    TWILIO_ACCOUNT_SID: str = "ACmockaccountsid00000000000000000"
    TWILIO_AUTH_TOKEN: str = "mockauthtoken0000000000000000000"
    TWILIO_PHONE_NUMBER: str = "+15005550006"
    TWILIO_TWIML_APP_SID: str = "APmocktwimlappid000000000000000"
    TWILIO_API_KEY: str = "SKmockapikey000000000000000000000"
    TWILIO_API_SECRET: str = "mockapisecret000000000000000000"
    BASE_URL: str = "http://localhost:8000"

    @property
    def allowed_origins_list(self) -> List[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",")]

    @property
    def pii_entities_list(self) -> List[str]:
        return [e.strip() for e in self.PII_ENTITIES.split(",")]

    @property
    def is_production(self) -> bool:
        return self.APP_ENV == "production"

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8", "extra": "ignore"}


# Singleton settings instance
settings = Settings()
