from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.1-flash-lite"
    use_firestore: bool = False
    firestore_collection: str = "recall_limit_cases"
    rate_limit_max_requests: int = 30
    rate_limit_window_seconds: int = 60
    static_dir: str = str(ROOT_DIR / "frontend" / "dist")
    max_interrogation_turns: int = 6
    max_strain_pips: int = 8
    max_flashes_per_scene: int = 3


def get_settings() -> Settings:
    return Settings()
