from typing import List, Union
from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    PROJECT_NAME: str = "Tài Xỉu Realtime Gateway Service"
    PORT: int = 8004
    API_V1_STR: str = "/api/v1"

    # JWT Authentication (Đồng bộ với Auth Service và Game Service)
    SECRET_KEY: str = "taixiu_super_secure_jwt_secret_key_change_me_in_prod_2026"
    ALGORITHM: str = "HS256"

    # Internal API Secret Key cho giao tiếp giữa các services
    INTERNAL_API_KEY: str = "internal_service_secret_taixiu_game_engine_key_2026"

    # Redis Pub/Sub Configuration
    REDIS_URL: str = "redis://redis:6379/0"
    REDIS_CHANNEL_BROADCAST: str = "taixiu:events:broadcast"
    REDIS_CHANNEL_USER_PREFIX: str = "taixiu:events:user:"
    REDIS_CHANNEL_ADMIN: str = "taixiu:events:admin"

    # WebSocket connection management
    PING_INTERVAL_SECONDS: int = 25
    PING_TIMEOUT_SECONDS: int = 60
    MAX_CONNECTIONS_PER_IP: int = 50

    # CORS
    BACKEND_CORS_ORIGINS: List[str] = ["*"]

    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",") if i.strip()]
        return v

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()

