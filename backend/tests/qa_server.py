"""Deterministic test-only QA server for RECALL LIMIT.

Reuses app.demo_case as the single source of truth; excluded from Docker via .dockerignore.
"""

from __future__ import annotations

import os
from pathlib import Path
from app.config import Settings
from app.demo_case import (
    build_sample_case,
    demo_evaluate_deduction,
    demo_interrogate_reply,
)
from app.gemini_service import GeminiService
from app.main import create_app
from app.schemas import DialogueTurn, GeminiDeductionGrade, InternalCase, InternalSuspect


class QAGeminiStub(GeminiService):
    def __init__(self, settings: Settings) -> None:
        super().__init__(settings)

    @property
    def is_configured(self) -> bool:
        return True

    def generate_case(self) -> InternalCase:
        return build_sample_case(case_id="case-demo-001", target_scene="C")

    def interrogate(
        self,
        case: InternalCase,
        suspect: InternalSuspect,
        question: str,
        history: list[DialogueTurn],
    ) -> str:
        return demo_interrogate_reply(suspect, question)

    def evaluate_deduction(
        self,
        case: InternalCase,
        mastermind: str,
        other_victims_reason: str,
        scapegoat_role: str,
    ) -> GeminiDeductionGrade:
        return demo_evaluate_deduction(mastermind, other_victims_reason, scapegoat_role)


def build_qa_app():
    root = Path(__file__).resolve().parents[2]
    settings = Settings(static_dir=str(root / "frontend" / "dist"))
    return create_app(settings_override=settings, gemini_override=QAGeminiStub(settings))


qa_app = build_qa_app()

if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("PORT", "8082"))
    uvicorn.run(qa_app, host="127.0.0.1", port=port)
