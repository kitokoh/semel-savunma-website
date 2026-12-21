"""Operator-controlled configuration."""
from dataclasses import dataclass
import os
from zoneinfo import ZoneInfo

def integer(name, default, low, high):
    value = int(os.environ.get(name, str(default)))
    if not low <= value <= high:
        raise ValueError(f"{name} must be between {low} and {high}")
    return value

@dataclass(frozen=True)
class Settings:
    database_url: str
    ollama_url: str
    model: str
    timeout: int
    timezone: str
    start_hour: int
    end_hour: int
    min_free_mb: int
    poll_seconds: int
    lease_seconds: int
    context_tokens: int
    threads: int

    @classmethod
    def load(cls):
        timeout = integer("NOVATECH_MODEL_TIMEOUT", 180, 5, 900)
        tz = os.environ.get("NOVATECH_TIMEZONE", "Europe/Istanbul")
        ZoneInfo(tz)
        return cls(
            os.environ.get("NOVATECH_DATABASE_URL", "sqlite:///novatech.db"),
            os.environ.get("NOVATECH_OLLAMA_URL", "http://127.0.0.1:11434"),
            os.environ.get("NOVATECH_MODEL", "qwen3:4b"),
            timeout, tz,
            integer("NOVATECH_START_HOUR", 1, 0, 23),
            integer("NOVATECH_END_HOUR", 6, 0, 23),
            integer("NOVATECH_MIN_FREE_MB", 6144, 0, 32768),
            integer("NOVATECH_POLL_SECONDS", 10, 1, 300),
            timeout + 120,
            integer("NOVATECH_CONTEXT_TOKENS", 8192, 2048, 16384),
            integer("NOVATECH_MODEL_THREADS", 2, 1, 32),
        )

