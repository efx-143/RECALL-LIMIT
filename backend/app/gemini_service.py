from __future__ import annotations

import json
import random
import time
import uuid
from typing import Any
import httpx
from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel

from app.config import Settings
from app.prompts import (
    build_case_generation_prompt,
    build_deduction_prompt,
    build_interrogation_prompt,
)
from app.schemas import (
    DialogueTurn,
    GeminiCaseDraft,
    GeminiDeductionGrade,
    GeminiInterrogationReply,
    InternalCase,
    InternalSuspect,
    SceneId,
)
from app.validator import validate_internal_case

_STRIP_SCHEMA_KEYS = {
    "minimum",
    "maximum",
    "minItems",
    "maxItems",
    "minLength",
    "maxLength",
    "title",
    "default",
}


def _strip_schema(node: Any) -> Any:
    if isinstance(node, dict):
        out: dict[str, Any] = {}
        for k, v in node.items():
            if k == "properties" and isinstance(v, dict):
                # Never strip real model field names like "title" inside "properties"
                out[k] = {prop_name: _strip_schema(prop_val) for prop_name, prop_val in v.items()}
            elif k in _STRIP_SCHEMA_KEYS:
                continue
            else:
                out[k] = _strip_schema(v)
        return out
    if isinstance(node, list):
        return [_strip_schema(item) for item in node]
    return node


def _clean_json_schema(model_cls: type[BaseModel], omit_props: set[str] | None = None) -> dict[str, Any]:
    schema = _strip_schema(model_cls.model_json_schema())
    if omit_props:
        for def_val in (schema.get("$defs") or {}).values():
            if isinstance(def_val, dict):
                props = def_val.get("properties")
                if isinstance(props, dict):
                    for key in omit_props:
                        props.pop(key, None)
                req = def_val.get("required")
                if isinstance(req, list):
                    def_val["required"] = [r for r in req if r not in omit_props]
    return schema


def _clamp(value: Any, lo: float, hi: float) -> float:
    return max(lo, min(hi, float(value)))


def _clamp_draft_payload(raw: dict[str, Any]) -> dict[str, Any]:
    for scene in raw.get("scenes", []):
        if not isinstance(scene, dict):
            continue
        limit = float(scene.get("mental_limit_pct", 0))
        for track_key in ("actors", "props", "truth_replay_keyframes"):
            for track in scene.get(track_key, []) or []:
                if not isinstance(track, dict):
                    continue
                for kf in track.get("keyframes", []) or []:
                    if not isinstance(kf, dict):
                        continue
                    if "x" in kf:
                        kf["x"] = round(_clamp(kf["x"], -4.8, 4.8), 3)
                    if "z" in kf:
                        kf["z"] = round(_clamp(kf["z"], -3.8, 3.8), 3)
                    if "y" in kf:
                        kf["y"] = round(_clamp(kf["y"], 0.0, 3.5), 3)
                    if "t" in kf:
                        kf["t"] = round(_clamp(kf["t"], 0.0, 100.0), 2)
        for hs in scene.get("hotspots", []) or []:
            if not isinstance(hs, dict):
                continue
            if "x" in hs:
                hs["x"] = round(_clamp(hs["x"], -4.8, 4.8), 3)
            if "z" in hs:
                hs["z"] = round(_clamp(hs["z"], -3.8, 3.8), 3)
            if "t_min" in hs and "t_max" in hs:
                t_min = _clamp(hs["t_min"], max(0.0, limit), 100.0)
                t_max = _clamp(hs["t_max"], max(0.0, limit), 100.0)
                hs["t_min"], hs["t_max"] = round(min(t_min, t_max), 2), round(max(t_min, t_max), 2)
        for fl in scene.get("flash_pool", []) or []:
            if not isinstance(fl, dict):
                continue
            if "ghost_x" in fl:
                fl["ghost_x"] = round(_clamp(fl["ghost_x"], -4.8, 4.8), 3)
            if "ghost_z" in fl:
                fl["ghost_z"] = round(_clamp(fl["ghost_z"], -3.8, 3.8), 3)
            if "t_anchor" in fl:
                fl["t_anchor"] = round(_clamp(fl["t_anchor"], 0.0, 100.0), 2)
        for cap in scene.get("truth_captions", []) or []:
            if not isinstance(cap, dict):
                continue
            if "t_start" in cap and "t_end" in cap:
                t0 = _clamp(cap["t_start"], 0.0, 100.0)
                t1 = _clamp(cap["t_end"], 0.0, 100.0)
                cap["t_start"], cap["t_end"] = round(min(t0, t1), 2), round(max(t0, t1), 2)
    return raw


class GeminiNotConfiguredError(RuntimeError):
    """Raised when GEMINI_API_KEY is missing in production."""


class GeminiGenerationError(RuntimeError):
    """Raised when Gemini fails to return a valid structured response."""


class GeminiService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    @property
    def is_configured(self) -> bool:
        return bool(self.settings.gemini_api_key.strip())

    def _client(self) -> genai.Client:
        if not self.is_configured:
            raise GeminiNotConfiguredError(
                "GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in .env or Cloud Run secrets to generate live mysteries."
            )
        return genai.Client(
            api_key=self.settings.gemini_api_key.strip(),
            http_options=types.HttpOptions(timeout=45000),
        )

    def _call_model(self, client: genai.Client, contents: str, config: types.GenerateContentConfig):
        candidates = list(dict.fromkeys([
            self.settings.gemini_model,
            "gemini-3.1-flash-lite",
            "gemini-3.5-flash-lite",
            "gemini-3.8-flash",
        ]))

        last_exc: Exception | None = None
        for model_name in candidates:
            max_attempts = 2 if model_name == self.settings.gemini_model else 1
            active_config = config
            for attempt in range(max_attempts):
                try:
                    return client.models.generate_content(
                        model=model_name,
                        contents=contents,
                        config=active_config,
                    )
                except genai_errors.APIError as exc:
                    last_exc = exc
                    # Gracefully retry without thinking_config if a model rejects thinking_budget=0
                    if exc.code == 400 and active_config.thinking_config is not None:
                        active_config = active_config.model_copy(update={"thinking_config": None})
                        try:
                            return client.models.generate_content(
                                model=model_name,
                                contents=contents,
                                config=active_config,
                            )
                        except genai_errors.APIError as inner_exc:
                            last_exc = inner_exc
                            if inner_exc.code in (429, 503, 504):
                                continue
                            raise GeminiGenerationError(f"Gemini API error ({inner_exc.code}): {inner_exc.message}") from inner_exc
                    if exc.code in (429, 503, 504):
                        if attempt + 1 < max_attempts:
                            time.sleep(0.8)
                        continue
                    raise GeminiGenerationError(f"Gemini API error ({exc.code}): {exc.message}") from exc
                except (TimeoutError, httpx.TimeoutException) as exc:
                    last_exc = exc
                    continue

        raise GeminiGenerationError(
            "Gemini API is temporarily experiencing high demand. Please click BEGIN again in a moment."
        ) from last_exc

    def generate_case(self) -> InternalCase:
        client = self._client()
        target_scene: SceneId = random.choice(["A", "B", "C"])
        last_errors: list[str] | None = None
        case_schema = _clean_json_schema(GeminiCaseDraft, omit_props={"truth_replay_keyframes"})

        for attempt in range(2):
            prompt = build_case_generation_prompt(target_scene, feedback_errors=last_errors)
            response = self._call_model(
                client,
                prompt,
                types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_json_schema=case_schema,
                    temperature=0.85,
                    max_output_tokens=6144,
                    thinking_config=types.ThinkingConfig(thinking_budget=0),
                ),
            )
            if not response.text:
                last_errors = ["Model returned empty response text."]
                continue

            try:
                raw = json.loads(response.text)
                if isinstance(raw, dict):
                    raw = _clamp_draft_payload(raw)
                draft = GeminiCaseDraft.model_validate(raw)
                case = InternalCase(
                    case_id=str(uuid.uuid4()),
                    **draft.model_dump(),
                    strain_remaining=self.settings.max_strain_pips,
                    max_strain=self.settings.max_strain_pips,
                )
            except Exception as exc:
                last_errors = [f"Schema validation error: {exc}"]
                continue

            errors = validate_internal_case(case)
            if not errors:
                return case
            last_errors = errors

        raise GeminiGenerationError(
            f"Generated case failed validation after retry: {'; '.join(last_errors or ['unknown error'])}"
        )

    def interrogate(
        self,
        case: InternalCase,
        suspect: InternalSuspect,
        question: str,
        history: list[DialogueTurn],
    ) -> str:
        client = self._client()
        prompt = build_interrogation_prompt(case, suspect, question, history)
        response = self._call_model(
            client,
            prompt,
            types.GenerateContentConfig(
                response_mime_type="application/json",
                response_json_schema=_clean_json_schema(GeminiInterrogationReply),
                temperature=0.7,
                max_output_tokens=200,
                thinking_config=types.ThinkingConfig(thinking_budget=0),
            ),
        )
        if not response.text:
            raise GeminiGenerationError("Model returned empty interrogation reply.")
        parsed = GeminiInterrogationReply.model_validate_json(response.text)
        return parsed.reply.strip()[:220]

    def evaluate_deduction(
        self,
        case: InternalCase,
        mastermind: str,
        other_victims_reason: str,
        scapegoat_role: str,
    ) -> GeminiDeductionGrade:
        client = self._client()
        prompt = build_deduction_prompt(case, mastermind, other_victims_reason, scapegoat_role)
        response = self._call_model(
            client,
            prompt,
            types.GenerateContentConfig(
                response_mime_type="application/json",
                response_json_schema=_clean_json_schema(GeminiDeductionGrade),
                temperature=0.25,
                max_output_tokens=500,
                thinking_config=types.ThinkingConfig(thinking_budget=0),
            ),
        )
        if not response.text:
            raise GeminiGenerationError("Model returned empty deduction grade.")
        return GeminiDeductionGrade.model_validate_json(response.text)
