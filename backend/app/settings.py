"""Runtime configuration, read once from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass

DEV_SECRET = "dev-only-insecure-secret-do-not-use-in-production"


def _csv(value: str | None) -> tuple[str, ...]:
    return tuple(v.strip().rstrip("/") for v in (value or "").split(",") if v.strip())


@dataclass(frozen=True)
class Settings:
    env: str
    secret_key: str
    allowed_origins: tuple[str, ...]
    supabase_url: str | None
    supabase_anon_key: str | None
    supabase_jwt_secret: str | None
    database_url: str | None
    stats_key: str | None = None

    @property
    def supabase(self) -> bool:
        return bool(self.supabase_url and self.supabase_anon_key)

    def origin_allowed(self, origin: str | None) -> bool:
        if "*" in self.allowed_origins:
            return True
        if not origin:
            # Non-browser clients (tests, curl) send no Origin header.
            return True
        return origin.rstrip("/") in self.allowed_origins


def load_settings() -> Settings:
    env = os.getenv("APP_ENV", "development")
    secret = os.getenv("SECRET_KEY") or ""
    if not secret:
        if env == "production":
            raise RuntimeError("SECRET_KEY must be set when APP_ENV=production")
        secret = DEV_SECRET
    origins = _csv(os.getenv("ALLOWED_ORIGINS")) or (
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    )
    return Settings(
        env=env,
        secret_key=secret,
        allowed_origins=origins,
        supabase_url=(os.getenv("SUPABASE_URL") or "").rstrip("/") or None,
        supabase_anon_key=os.getenv("SUPABASE_ANON_KEY") or None,
        supabase_jwt_secret=os.getenv("SUPABASE_JWT_SECRET") or None,
        database_url=os.getenv("DATABASE_URL") or None,
        stats_key=os.getenv("STATS_KEY") or None,
    )
