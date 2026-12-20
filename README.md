# RECALL LIMIT

An original isometric 3D time-rewind detective mystery built with **React Three Fiber**, **FastAPI**, and **Google Gemini (`google-genai` Structured Outputs)**.

Every case is generated fresh around a staged serial-killer pattern hiding one targeted murder across three floating glass-walled isometric islands:
- **Scene A — The Corner Watch Shop** (`mental_limit_pct`: `60–68%`)
- **Scene B — The Elevated Station Alley** (`mental_limit_pct`: `43–51%`)
- **Scene C — The Glass Penthouse Study** (`mental_limit_pct`: `26–34%`)

Rewind each island from `100%` back toward its crimson **Mental Limit**, trigger **Force Recall** (or **Emergency Overdrive** when strain pips run out), inspect glowing floor evidence pads, interrogate the **Travelling Salesman** vs **Insider**, submit an open-ended 3-part theory, and shatter the Mental Limit to unlock the **unredacted `0% → 100%` 3D Truth Replay**.

---

## Architecture

```mermaid
flowchart LR
    UI["React 18 + Timelie-style Vector HUD"]
    R3F["React Three Fiber Isometric 3D Engine\n(GlassIsland, StylizedActor, AtmosphericVoid)"]
    Audio["Web Audio Noir Synth\n(Pad, Scrub Ticks, Heartbeat, Shatter)"]
    API["FastAPI Backend (7 Endpoints)\n+ Strict ClientCase Redaction"]
    Val["Case Validator\n(Descending >=12 gap, IP denylist, bounds)"]
    Rate["Sliding-Window Rate Limiter\n(30 req / 60s per IP)"]
    Store["SessionStore\n(InMemory LRU / optional Firestore)"]
    Gemini["Google Gemini API\n(google-genai Structured Outputs)"]

    UI <--> R3F
    UI --> Audio
    UI <--> API
    API --> Rate
    API --> Val
    API <--> Store
    API <--> Gemini
```

### API Endpoints
- `GET /api/health` — readiness & Gemini configuration state
- `POST /api/generate-case` — generates, validates, redacts, and stores a randomized 3-scene mystery (`503` when `GEMINI_API_KEY` is unset; zero fake production fallback)
- `GET /api/case/{case_id}` — returns sanitized (or truth-unlocked) `ClientCase`
- `POST /api/pin-hotspot` — idempotently pins an evidence observation
- `POST /api/force-flash` — consumes 1 of 8 shared strain pips (max 3/scene) or triggers **Emergency Overdrive** so players never soft-lock
- `POST /api/interrogate` — live Gemini suspect Q&A (max 6 turns/suspect, 220 chars)
- `POST /api/evaluate-deduction` — grades the 3-part open-ended theory (`CASE CLOSED` / `PARTIAL TRUTH` / `COLD CASE`, `0–100`) and unlocks the `0% → 100%` Truth Replay

---

## Multi-Modal Asset Audit

| Asset Type | Status | Details |
| :--- | :--- | :--- |
| **AI Portraits (3)** | Generated (`webp`, 512×512) | `portrait_detective.webp`, `portrait_salesman.webp`, `portrait_insider.webp` (32.9 KB total) |
| **AI Case / Scene Cards (4)** | Generated (`webp`, 768×432) | `card_calling_card.webp`, `card_scene_a_shop.webp`, `card_scene_b_alley.webp`, `card_scene_c_study.webp` (58.7 KB total) |
| **AI Void Backdrop & Floor Texture (2)** | Generated (`webp`) | `backdrop_void.webp` (1024×576, 5.8 KB), `tex_slate_grid.webp` (1024×1024 seamless, 6.1 KB) |
| **3D Models (`.glb`)** | Procedural fallback + drop-in loader | No Blender/3D generator CLI in this environment. Crisp clay-matte articulated low-poly 3D geometry built directly in React Three Fiber (`StylizedActor.tsx`, `GlassIsland.tsx`, `KineticClueProp.tsx`). `manifest.json` + `OptionalGlbActor` automatically load drop-in `.glb` models from `frontend/public/assets/models/` when added (zero 404s when `null`). |
| **Video Loops (`.mp4`/`.webm`)** | Real-time WebGL shaders | No Veo/video generation endpoint in this environment. Real-time drifting 3D island title scene, chromatic prism/glitch Force Recall overlay, and crystalline timeline shatter VFX. |
| **Atmospheric Audio** | Procedural Web Audio API | `frontend/src/audio/synth.ts`: dreamy pad, rain hiss, velocity-mapped reverse scrub ticks, stress heartbeat, Force Recall drop, glass-shatter unlock chord. |

Total `frontend/public/assets/generated/*.webp` footprint: **103.5 KB** (`frontend/dist` total: **1.3 MB**).

---

## Playtest Locally & Deploy to Cloud Run

1. **Install & Run Locally with `GEMINI_API_KEY`:**
   ```bash
   export GEMINI_API_KEY="your-gemini-api-key"
   npm --prefix frontend run build
   PYTHONPATH=backend backend/.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8080
   ```
   *(Optional dev QA fixture without a key: `PYTHONPATH=backend backend/.venv/bin/python backend/tests/qa_server.py`)*

2. **Run Tests:**
   ```bash
   backend/.venv/bin/pytest -c backend/pytest.ini -v backend/tests/test_api.py
   ```

3. **Deploy to Google Cloud Run (with Secret Manager):**
   ```bash
   gcloud run deploy recall-limit --source . --region us-central1 --max-instances 5 --memory 512Mi --allow-unauthenticated --set-secrets GEMINI_API_KEY=GEMINI_API_KEY:latest
   ```

---

## Record 1080p Demo Trailer

`scripts/record_demo.py` (excluded from Docker) records a scripted Playwright + FFmpeg MP4 trailer:

```bash
pip install playwright && playwright install chromium
python3 scripts/record_demo.py --url http://127.0.0.1:8082 --out demo_trailer.mp4
```

---

## Controls
- `Drag ◇` / `←` `→` — scrub / rewind time (`100% → mental_limit_pct`)
- `Space` — play / pause timeline (and auto-scrubbed Truth Replay)
- `F` — Force Recall past the crimson Mental Limit
- `1` / `2` / `3` — switch floating islands (`A` Watch Shop, `B` Station Alley, `C` Glass Study)
- `E` — toggle Evidence Board
