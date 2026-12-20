from __future__ import annotations

from app.schemas import DialogueTurn, InternalCase, InternalSuspect, SceneId


def build_case_generation_prompt(target_scene: SceneId, feedback_errors: list[str] | None = None) -> str:
    feedback_block = ""
    if feedback_errors:
        joined = "\n- ".join(feedback_errors)
        feedback_block = f"""
IMPORTANT CORRECTION FROM PREVIOUS ATTEMPT:
Fix every single one of these validation failures:
- {joined}
"""

    return f"""You are the lead narrative architect for RECALL LIMIT, an original fair-play isometric 3D noir time-rewind detective mystery.

STRICT ORIGINAL IP RULES:
- Invent 100% original character names, places, organizations, and calling-card motifs.
- NEVER reference any copyrighted novels, detectives, authors, or games.

CORE MYSTERY STRUCTURE:
Create a taut, clever mystery built around a **staged serial-killer pattern hiding ONE targeted murder**, framing an anxious blackout-prone travelling salesman as the scapegoat.
- The **TRUE TARGET MURDER** for this case MUST be **Scene {target_scene}** (`true_target_scene: "{target_scene}"`).
- The other two scenes are staged decoys made to look like random serial killings by leaving the same crimson Calling Card motif.

MANDATORY 3 FLOATING ISOMETRIC SCENES (ordered A, B, C):
1. Scene A — `"island_theme": "watch_shop"`, The Corner Watch Shop:
   - `mental_limit_pct` MUST be an integer in `[60, 68]` (e.g. 64).
   - Ordinary artisan/watchmaker victim, glass display counter, glowing wall clock, crimson calling card prop, nervous travelling salesman near doorway.
2. Scene B — `"island_theme": "station_alley"`, The Elevated Station Alley:
   - `mental_limit_pct` MUST be an integer in `[43, 51]` (e.g. 47).
   - Second victim near transit turnstiles, neon-trimmed glass shelter, amber streetlamp, bench. Force Recall flashes reveal the salesman clutching his head in agony / suffering a blackout.
3. Scene C — `"island_theme": "glass_study"`, The Glass Penthouse Study:
   - `mental_limit_pct` MUST be an integer in `[26, 34]` (e.g. 30).
   - Wealthy/influential victim, tall glass walls, mahogany desk, glowing teal banker's lamp, bookshelf wall. Force Recall flashes reveal a tense confrontation with the insider + a physical contradiction proving the calling card was planted AFTER the murder or the scapegoat was not responsible.

HARD TIMELINE & SPATIAL CONSTRAINTS (KEEP JSON COMPACT FOR FAST GENERATION):
- Strictly descending limits with >=12 gap: `A - B >= 12`, `B - C >= 12`.
- Keep all coordinates inside `x in [-4.5, 4.5]`, `z in [-3.5, 3.5]`, `y in [0.0, 2.0]`.
- Keep EVERY prose string punchy and short (**max 14–16 words** per summary/observation/flash/caption).
- Per scene output:
  - Exactly **3 `actors`** (include `"detective"` + victim + suspect), **3 keyframes** each spanning `t=0`, `t=limit`, `t=100`.
  - **2–3 `props`** (always include `"calling_card"`), **2–3 keyframes** each spanning `0..100`.
  - **2–3 `hotspots`** with `mental_limit_pct <= t_min <= t_max <= 100`.
  - **3 `flash_pool`** items (`scene_id` matching scene, `t_anchor < mental_limit_pct`) using varied `sensory_type` in `["SOUND", "FRAGMENT_DIALOGUE", "VISUAL_GLIMPSE", "PHYSICAL_TELL"]`.
  - **3 `truth_captions`** spanning `0..100` in crisp noir sentences.

SUSPECTS (exactly 2):
- `id: "salesman"` — anxious, blackout-prone travelling salesman (innocent scapegoat).
- `id: "insider"` — composed heir, partner, assistant, or spouse (true mastermind tied to Scene {target_scene}).

Return pure valid JSON only with zero extra commentary.
{feedback_block}"""


def build_interrogation_prompt(
    case: InternalCase,
    suspect: InternalSuspect,
    question: str,
    history: list[DialogueTurn],
) -> str:
    pinned_lines = (
        "\n".join(f"- [Scene {p.scene_id}] {p.label}: {p.observation}" for p in case.pinned_hotspots)
        or "- (No physical hotspots pinned yet.)"
    )
    flash_lines = (
        "\n".join(f"- [Scene {f.scene_id} / {f.sensory_type}] {f.text}" for f in case.revealed_flashes)
        or "- (No Force Recall fragments unlocked yet.)"
    )
    convo_lines = (
        "\n".join(f"Detective: {t.question}\n{suspect.name}: {t.answer}" for t in history[-5:])
        or "(First question in this interview.)"
    )

    return f"""You are roleplaying **{suspect.name}** ({suspect.role_label}) in the noir detective game RECALL LIMIT.

CHARACTER SHEET (stay in character, never break the fourth wall):
- Demeanor: {suspect.demeanor}
- Public Bio: {suspect.public_bio}
- Secret Alibi: {suspect.secret_alibi}
- Secret Motive: {suspect.secret_motive}
- Secret Knowledge: {suspect.secret_knowledge}
- Secret Contradiction (if pressed with strong evidence, slip slightly without confessing everything instantly): {suspect.secret_contradiction}

CASE TRUTH (for consistency — do NOT dump verbatim):
- True target scene: {case.true_target_scene}
- Calling card motif: {case.calling_card_motif}

EVIDENCE THE DETECTIVE HAS UNCOVERED:
Pinned Hotspots:
{pinned_lines}
Recall Flash Fragments:
{flash_lines}

RECENT INTERROGATION:
{convo_lines}

DETECTIVE'S NEW QUESTION:
"{question}"

Reply in character in 1–2 crisp noir sentences, STRICTLY under 205 characters total. No quotation marks around the whole reply, no stage-direction bloat."""


def build_deduction_prompt(
    case: InternalCase,
    mastermind: str,
    other_victims_reason: str,
    scapegoat_role: str,
) -> str:
    return f"""You are a sharp noir chief investigator grading a player's 3-part open-ended theory in RECALL LIMIT.

GROUND TRUTH (server-only):
- True target scene: Scene {case.true_target_scene}
- True mastermind: {case.mastermind_name} (also accept clearly identifying the Insider role/motive)
- Why other two victims were killed (decoy rationale): {case.decoy_rationale}
- Scapegoat's true role: {case.scapegoat_true_role}
- Full hidden truth: {case.hidden_truth}

PLAYER'S SUBMISSION:
1. Real mastermind: "{mastermind}"
2. Why the other two victims were killed: "{other_victims_reason}"
3. Scapegoat's true role: "{scapegoat_role}"

GRADING RUBRIC (semantic, fair — never penalize phrasing if the reasoning is right):
- Part 1 (Mastermind): 0–40 pts
- Part 2 (Decoy pattern / other two victims): 0–35 pts
- Part 3 (Scapegoat framed / blackout patsy): 0–25 pts
- Verdict thresholds:
  - `CASE CLOSED` if score >= 72
  - `PARTIAL TRUTH` if 40 <= score <= 71
  - `COLD CASE` if score < 40

Return crisp noir detective critique explaining what landed and what stayed buried behind the limit. Keep `critique` under 300 characters and each `part_feedback` field under 140 characters."""
