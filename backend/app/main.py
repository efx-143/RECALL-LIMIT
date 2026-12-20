from __future__ import annotations

import asyncio
import uuid
from pathlib import Path
from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import Settings, get_settings
from app.demo_case import (
    build_sample_case,
    demo_evaluate_deduction,
    demo_interrogate_reply,
)
from app.gemini_service import (
    GeminiGenerationError,
    GeminiNotConfiguredError,
    GeminiService,
)
from app.rate_limit import SlidingWindowRateLimiter
from app.schemas import (
    ClientCase,
    DeductionPartFeedback,
    DeductionRequest,
    DialogueTurn,
    ForceFlashItem,
    ForceFlashRequest,
    ForceFlashResponse,
    InterrogateRequest,
    InterrogateResponse,
    PinHotspotRequest,
    PinnedHotspot,
    VerdictResponse,
    to_client_case,
)
from app.store import SessionStore, create_session_store


def create_app(
    settings_override: Settings | None = None,
    gemini_override: GeminiService | None = None,
    store_override: SessionStore | None = None,
    rate_limiter_override: SlidingWindowRateLimiter | None = None,
) -> FastAPI:
    settings = settings_override or get_settings()
    gemini_service = gemini_override or GeminiService(settings)
    store = store_override or create_session_store(settings)
    rate_limiter = rate_limiter_override or SlidingWindowRateLimiter(
        max_requests=settings.rate_limit_max_requests,
        window_seconds=settings.rate_limit_window_seconds,
    )

    app = FastAPI(title="RECALL LIMIT API", version="1.0.0")

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    def _to_client(case) -> ClientCase:
        return to_client_case(
            case,
            max_flashes_per_scene=settings.max_flashes_per_scene,
            max_interrogation_turns=settings.max_interrogation_turns,
        )

    async def enforce_rate_limit(request: Request) -> None:
        await rate_limiter.check(request)

    @app.get("/api/health")
    async def health():
        return {
            "status": "ok",
            "gemini_configured": gemini_service.is_configured,
            "model": settings.gemini_model,
            "store": store.backend_name,
        }

    @app.post("/api/generate-case", response_model=ClientCase, dependencies=[Depends(enforce_rate_limit)])
    async def generate_case():
        try:
            case = await asyncio.to_thread(gemini_service.generate_case)
        except GeminiNotConfiguredError as exc:
            raise HTTPException(status_code=503, detail=str(exc)) from exc
        except GeminiGenerationError as exc:
            raise HTTPException(status_code=502, detail=str(exc)) from exc
        await store.save(case)
        return _to_client(case)

    @app.post("/api/demo-case", response_model=ClientCase, dependencies=[Depends(enforce_rate_limit)])
    async def create_demo_case():
        demo_id = f"demo-{uuid.uuid4().hex[:10]}"
        case = build_sample_case(case_id=demo_id, target_scene="C")
        await store.save(case)
        return _to_client(case)

    @app.get("/api/case/{case_id}", response_model=ClientCase)
    async def get_case(case_id: str):
        case = await store.get(case_id)
        if case is None:
            raise HTTPException(status_code=404, detail="Case not found.")
        return _to_client(case)

    @app.post("/api/pin-hotspot", response_model=ClientCase, dependencies=[Depends(enforce_rate_limit)])
    async def pin_hotspot(payload: PinHotspotRequest):
        case = await store.get(payload.case_id)
        if case is None:
            raise HTTPException(status_code=404, detail="Case not found.")
        scene = next((s for s in case.scenes if s.id == payload.scene_id), None)
        if scene is None:
            raise HTTPException(status_code=404, detail="Scene not found.")
        hotspot = next((h for h in scene.hotspots if h.id == payload.hotspot_id), None)
        if hotspot is None:
            raise HTTPException(status_code=404, detail="Hotspot not found.")

        already = any(
            p.scene_id == payload.scene_id and p.hotspot_id == payload.hotspot_id
            for p in case.pinned_hotspots
        )
        if not already:
            case.pinned_hotspots.append(
                PinnedHotspot(
                    scene_id=payload.scene_id,
                    hotspot_id=hotspot.id,
                    label=hotspot.label,
                    observation=hotspot.observation,
                    t_pinned=hotspot.t_max,
                )
            )
            await store.save(case)
        return _to_client(case)

    @app.post("/api/force-flash", response_model=ForceFlashResponse, dependencies=[Depends(enforce_rate_limit)])
    async def force_flash(payload: ForceFlashRequest):
        case = await store.get(payload.case_id)
        if case is None:
            raise HTTPException(status_code=404, detail="Case not found.")
        scene = next((s for s in case.scenes if s.id == payload.scene_id), None)
        if scene is None:
            raise HTTPException(status_code=404, detail="Scene not found.")

        used = case.flashes_used_by_scene.get(scene.id, 0)
        can_use_normal = case.strain_remaining > 0 and used < settings.max_flashes_per_scene

        if can_use_normal:
            case.strain_remaining -= 1
            case.flashes_used_by_scene[scene.id] = used + 1
            idx = min(used, len(scene.flash_pool) - 1)
            flash = scene.flash_pool[idx].model_copy(update={"is_overdrive": False})
        else:
            # Emergency Overdrive prevents any player soft-lock when strain pips are depleted.
            pool_idx = used % len(scene.flash_pool)
            base_flash = scene.flash_pool[pool_idx]
            overdrive_text = (
                f"[OVERDRIVE STATIC] ...{base_flash.text}... // {scene.hidden_truth_below_limit[:96]}..."
            )
            flash = ForceFlashItem(
                id=f"overdrive-{scene.id}-{used}",
                scene_id=scene.id,
                sensory_type=base_flash.sensory_type,
                t_anchor=max(0.0, float(scene.mental_limit_pct) * 0.45),
                text=overdrive_text,
                ghost_actor_role=base_flash.ghost_actor_role,
                ghost_x=base_flash.ghost_x,
                ghost_z=base_flash.ghost_z,
                ghost_pose=base_flash.ghost_pose,
                is_overdrive=True,
            )

        if not any(f.id == flash.id for f in case.revealed_flashes):
            case.revealed_flashes.append(flash)

        await store.save(case)
        return ForceFlashResponse(flash=flash, case=_to_client(case))

    @app.post("/api/interrogate", response_model=InterrogateResponse, dependencies=[Depends(enforce_rate_limit)])
    async def interrogate(payload: InterrogateRequest):
        case = await store.get(payload.case_id)
        if case is None:
            raise HTTPException(status_code=404, detail="Case not found.")
        suspect = next((s for s in case.suspects if s.id == payload.suspect_id), None)
        if suspect is None:
            raise HTTPException(status_code=404, detail="Suspect not found.")

        history = case.conversations.setdefault(suspect.id, [])
        if len(history) >= settings.max_interrogation_turns:
            raise HTTPException(
                status_code=400,
                detail=f"Maximum of {settings.max_interrogation_turns} questions reached for {suspect.name}.",
            )

        question = payload.question.strip()
        if not question:
            raise HTTPException(status_code=400, detail="Question cannot be empty.")

        if case.case_id.startswith("demo-"):
            reply = demo_interrogate_reply(suspect, question)
        else:
            try:
                reply = await asyncio.to_thread(
                    gemini_service.interrogate, case, suspect, question, history
                )
            except GeminiNotConfiguredError as exc:
                raise HTTPException(status_code=503, detail=str(exc)) from exc
            except GeminiGenerationError as exc:
                raise HTTPException(status_code=502, detail=str(exc)) from exc

        history.append(DialogueTurn(question=question, answer=reply))
        await store.save(case)
        return InterrogateResponse(
            suspect_id=suspect.id,
            reply=reply,
            turns_used=len(history),
            max_turns=settings.max_interrogation_turns,
            case=_to_client(case),
        )

    @app.post("/api/evaluate-deduction", response_model=VerdictResponse, dependencies=[Depends(enforce_rate_limit)])
    async def evaluate_deduction(payload: DeductionRequest):
        case = await store.get(payload.case_id)
        if case is None:
            raise HTTPException(status_code=404, detail="Case not found.")

        if payload.reveal_truth and not (
            payload.mastermind.strip()
            or payload.other_victims_reason.strip()
            or payload.scapegoat_role.strip()
        ):
            case.truth_unlocked = True
            case.verdict_attempted = True
            await store.save(case)
            return VerdictResponse(
                verdict=case.last_verdict or "COLD CASE",
                score=case.last_score or 0,
                critique="The Mental Limit fractures open. Every redacted second from 0% to 100% is now unsealed.",
                part_feedback=DeductionPartFeedback(
                    mastermind_feedback=f"True mastermind: {case.mastermind_name}.",
                    decoy_feedback=case.decoy_rationale,
                    scapegoat_feedback=case.scapegoat_true_role,
                ),
                truth_unlocked=True,
                case=_to_client(case),
            )

        if not (
            payload.mastermind.strip()
            and payload.other_victims_reason.strip()
            and payload.scapegoat_role.strip()
        ):
            raise HTTPException(
                status_code=400,
                detail="All three deduction fields are required unless revealing the full truth.",
            )

        if case.case_id.startswith("demo-"):
            grade = demo_evaluate_deduction(
                payload.mastermind.strip(),
                payload.other_victims_reason.strip(),
                payload.scapegoat_role.strip(),
            )
        else:
            try:
                grade = await asyncio.to_thread(
                    gemini_service.evaluate_deduction,
                    case,
                    payload.mastermind.strip(),
                    payload.other_victims_reason.strip(),
                    payload.scapegoat_role.strip(),
                )
            except GeminiNotConfiguredError as exc:
                raise HTTPException(status_code=503, detail=str(exc)) from exc
            except GeminiGenerationError as exc:
                raise HTTPException(status_code=502, detail=str(exc)) from exc

        case.verdict_attempted = True
        case.last_verdict = grade.verdict
        case.last_score = grade.score
        if grade.verdict == "CASE CLOSED" or payload.reveal_truth:
            case.truth_unlocked = True
        await store.save(case)

        return VerdictResponse(
            verdict=grade.verdict,
            score=grade.score,
            critique=grade.critique,
            part_feedback=grade.part_feedback,
            truth_unlocked=case.truth_unlocked,
            case=_to_client(case),
        )

    # Static SPA serving when frontend build exists
    static_path = Path(settings.static_dir)
    if static_path.is_dir():
        assets_dir = static_path / "assets"
        if assets_dir.is_dir():
            app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

        @app.get("/{full_path:path}")
        async def serve_spa(full_path: str):
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404, detail="API endpoint not found.")
            candidate = (static_path / full_path).resolve()
            if (
                full_path
                and candidate.is_file()
                and static_path.resolve() in candidate.parents
            ):
                return FileResponse(str(candidate))
            index_file = static_path / "index.html"
            if index_file.is_file():
                return FileResponse(str(index_file))
            raise HTTPException(status_code=404, detail="Frontend build not found.")

    return app


app = create_app()
