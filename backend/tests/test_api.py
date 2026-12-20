from __future__ import annotations

import json
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.gemini_service import GeminiService
from app.main import create_app
from app.rate_limit import SlidingWindowRateLimiter
from app.validator import validate_internal_case
from tests.qa_server import QAGeminiStub, build_sample_case


def _make_client(configured: bool = True, max_requests: int = 30) -> TestClient:
    settings = Settings(
        gemini_api_key="test-key" if configured else "",
        static_dir="/nonexistent-static-dir",
        rate_limit_max_requests=max_requests,
        rate_limit_window_seconds=60,
    )
    gemini = QAGeminiStub(settings) if configured else GeminiService(settings)
    limiter = SlidingWindowRateLimiter(max_requests=max_requests, window_seconds=60)
    app = create_app(settings_override=settings, gemini_override=gemini, rate_limiter_override=limiter)
    return TestClient(app)


def test_health_and_missing_api_key_returns_503():
    client = _make_client(configured=False)
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["gemini_configured"] is False

    gen = client.post("/api/generate-case")
    assert gen.status_code == 503
    assert "GEMINI_API_KEY" in gen.json()["detail"]


def test_validator_checks_limits_gap_bounds_and_ip_denylist():
    valid_case = build_sample_case()
    assert validate_internal_case(valid_case) == []

    # Gap < 12 should fail
    bad_gap = build_sample_case()
    bad_gap.scenes[1].mental_limit_pct = 55  # out of bounds & gap A(64)-B(55)=9 < 12
    errs = validate_internal_case(bad_gap)
    assert any("out of bounds" in e for e in errs)
    assert any(">= 12" in e for e in errs)

    # Original IP denylist should fail
    bad_ip = build_sample_case()
    bad_ip.case_title = "The Poirot Mystery"
    errs_ip = validate_internal_case(bad_ip)
    assert any("Original-IP" in e for e in errs_ip)


def test_strict_redaction_and_keyframe_clipping():
    client = _make_client(configured=True)
    resp = client.post("/api/generate-case")
    assert resp.status_code == 200
    data = resp.json()
    raw = json.dumps(data)

    # Server-only secrets must NOT appear
    for forbidden in [
        "true_target_scene",
        "hidden_truth",
        "hidden_truth_below_limit",
        "flash_pool",
        "secret_alibi",
        "secret_motive",
        "secret_knowledge",
        "secret_contradiction",
        "truth_replay_keyframes",
    ]:
        assert forbidden not in raw, f"Leaked field: {forbidden}"

    assert data["truth_overview"] is None
    assert data["truth_unlocked"] is False

    # Verify keyframes clipped at mental_limit_pct
    for scene in data["scenes"]:
        limit = scene["mental_limit_pct"]
        assert scene["truth_summary"] is None
        assert scene["truth_captions"] is None
        for actor in scene["actors"]:
            assert all(kf["t"] >= limit for kf in actor["keyframes"])
        for prop in scene["props"]:
            assert all(kf["t"] >= limit for kf in prop["keyframes"])


def test_pin_hotspot_and_force_flash_with_overdrive():
    client = _make_client(configured=True)
    case = client.post("/api/generate-case").json()
    cid = case["case_id"]

    # Pin hotspot idempotently
    hs_id = case["scenes"][0]["hotspots"][0]["id"]
    r1 = client.post("/api/pin-hotspot", json={"case_id": cid, "scene_id": "A", "hotspot_id": hs_id})
    assert r1.status_code == 200
    assert len(r1.json()["pinned_hotspots"]) == 1
    r2 = client.post("/api/pin-hotspot", json={"case_id": cid, "scene_id": "A", "hotspot_id": hs_id})
    assert len(r2.json()["pinned_hotspots"]) == 1

    # Consume all 3 normal flashes for Scene A
    for i in range(3):
        rf = client.post("/api/force-flash", json={"case_id": cid, "scene_id": "A"})
        assert rf.status_code == 200
        body = rf.json()
        assert body["flash"]["is_overdrive"] is False
        assert body["case"]["strain_remaining"] == 8 - (i + 1)

    # 4th flash in Scene A triggers Emergency Overdrive (no soft-lock!)
    ro = client.post("/api/force-flash", json={"case_id": cid, "scene_id": "A"})
    assert ro.status_code == 200
    assert ro.json()["flash"]["is_overdrive"] is True
    assert ro.json()["case"]["strain_remaining"] == 5


def test_interrogate_caps_and_length_validation():
    client = _make_client(configured=True)
    cid = client.post("/api/generate-case").json()["case_id"]

    too_long = client.post(
        "/api/interrogate",
        json={"case_id": cid, "suspect_id": "salesman", "question": "x" * 221},
    )
    assert too_long.status_code == 422

    for turn in range(6):
        ri = client.post(
            "/api/interrogate",
            json={"case_id": cid, "suspect_id": "salesman", "question": f"Where were you #{turn + 1}?"},
        )
        assert ri.status_code == 200
        assert ri.json()["turns_used"] == turn + 1

    capped = client.post(
        "/api/interrogate",
        json={"case_id": cid, "suspect_id": "salesman", "question": "One more question?"},
    )
    assert capped.status_code == 400


def test_deduction_unlocks_full_truth_replay():
    client = _make_client(configured=True)
    cid = client.post("/api/generate-case").json()["case_id"]

    verdict = client.post(
        "/api/evaluate-deduction",
        json={
            "case_id": cid,
            "mastermind": "Martin Solen the insider partner",
            "other_victims_reason": "They were staged decoy murders to create a fake pattern",
            "scapegoat_role": "Tomas Vane was an innocent blackout scapegoat framed by the stubs",
        },
    )
    assert verdict.status_code == 200
    body = verdict.json()
    assert body["verdict"] == "CASE CLOSED"
    assert body["score"] >= 72
    assert body["truth_unlocked"] is True
    assert body["case"]["truth_overview"]["true_target_scene"] == "C"

    # Full 0..100 keyframes & captions now unlocked
    for scene in body["case"]["scenes"]:
        assert scene["truth_summary"] is not None
        assert len(scene["truth_captions"]) >= 2
        assert any(any(kf["t"] == 0 for kf in actor["keyframes"]) for actor in scene["actors"])


def test_rate_limiter_returns_429():
    client = _make_client(configured=True, max_requests=2)
    assert client.post("/api/generate-case").status_code == 200
    assert client.post("/api/generate-case").status_code == 200
    third = client.post("/api/generate-case")
    assert third.status_code == 429
    assert "Retry-After" in third.headers


def test_spa_and_static_assets_serve_without_404():
    from pathlib import Path

    dist_dir = Path(__file__).resolve().parents[2] / "frontend" / "dist"
    assert dist_dir.is_dir(), "Run frontend build before testing static asset serving."
    settings = Settings(gemini_api_key="", static_dir=str(dist_dir))
    app = create_app(settings_override=settings, gemini_override=GeminiService(settings))
    client = TestClient(app)

    home = client.get("/")
    assert home.status_code == 200
    assert "RECALL LIMIT" in home.text

    manifest_resp = client.get("/assets/models/manifest.json")
    assert manifest_resp.status_code == 200
    manifest = manifest_resp.json()

    for key, asset_path in manifest["generatedImages"].items():
        img_resp = client.get(asset_path)
        assert img_resp.status_code == 200, f"Missing asset {key}: {asset_path}"
        assert "image/webp" in img_resp.headers.get("content-type", "")

    for model_key, model_path in manifest["models"].items():
        if model_path is None:
            continue
        m_resp = client.get(model_path)
        assert m_resp.status_code == 200, f"Missing GLB model {model_key}: {model_path}"
        assert m_resp.content[:4] == b"glTF", f"Invalid GLB header for {model_key}"


def test_demo_case_endpoint_redacts_and_runs_end_to_end():
    client = _make_client(configured=False)
    # Live generate-case still strictly requires GEMINI_API_KEY
    assert client.post("/api/generate-case").status_code == 503

    demo = client.post("/api/demo-case")
    assert demo.status_code == 200
    body = demo.json()
    cid = body["case_id"]
    assert cid.startswith("demo-")
    assert body["truth_unlocked"] is False
    assert body["truth_overview"] is None
    for scene in body["scenes"]:
        limit = scene["mental_limit_pct"]
        for actor in scene["actors"]:
            assert all(kf["t"] >= limit for kf in actor["keyframes"])

    # Full interactive walkthrough works offline without touching Gemini
    hs_id = body["scenes"][0]["hotspots"][0]["id"]
    assert client.post("/api/pin-hotspot", json={"case_id": cid, "scene_id": "A", "hotspot_id": hs_id}).status_code == 200
    assert client.post("/api/force-flash", json={"case_id": cid, "scene_id": "A"}).status_code == 200
    ir = client.post("/api/interrogate", json={"case_id": cid, "suspect_id": "salesman", "question": "Tell me about the dry stub."})
    assert ir.status_code == 200
    assert "stub" in ir.json()["reply"].lower()
    vr = client.post(
        "/api/evaluate-deduction",
        json={
            "case_id": cid,
            "mastermind": "Martin Solen the insider",
            "other_victims_reason": "staged decoys",
            "scapegoat_role": "Tomas was a framed blackout scapegoat",
        },
    )
    assert vr.status_code == 200
    assert vr.json()["verdict"] == "CASE CLOSED"
    assert vr.json()["truth_unlocked"] is True


