from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field

SceneId = Literal["A", "B", "C"]
SuspectId = Literal["salesman", "insider"]
SensoryType = Literal["SOUND", "FRAGMENT_DIALOGUE", "VISUAL_GLIMPSE", "PHYSICAL_TELL"]
ActorRole = Literal["detective", "salesman", "insider", "victim"]
ActorPose = Literal["standing", "leaning", "reaching", "clutching_head", "walking", "fallen"]
PropKind = Literal[
    "calling_card",
    "cup",
    "clock",
    "briefcase",
    "ledger",
    "lamp",
    "turnstile",
    "glass_shard",
]
VerdictLabel = Literal["CASE CLOSED", "PARTIAL TRUTH", "COLD CASE"]


class ActorKeyframe(BaseModel):
    t: float = Field(ge=0, le=100)
    x: float = Field(ge=-5.5, le=5.5)
    z: float = Field(ge=-4.5, le=4.5)
    yaw: float = 0.0
    pose: ActorPose = "standing"


class ActorTrack(BaseModel):
    id: str
    name: str
    role: ActorRole
    accent_color: str = "#22d3ee"
    keyframes: list[ActorKeyframe] = Field(min_length=2)


class PropKeyframe(BaseModel):
    t: float = Field(ge=0, le=100)
    x: float = Field(ge=-5.5, le=5.5)
    y: float = Field(default=0.0, ge=0.0, le=3.5)
    z: float = Field(ge=-4.5, le=4.5)
    rot_y: float = 0.0
    visible: bool = True
    state: str = "idle"


class PropTrack(BaseModel):
    id: str
    label: str
    kind: PropKind
    accent_color: str = "#ef4444"
    keyframes: list[PropKeyframe] = Field(min_length=2)


class Hotspot(BaseModel):
    id: str
    label: str
    observation: str
    x: float = Field(ge=-5.5, le=5.5)
    z: float = Field(ge=-4.5, le=4.5)
    t_min: float = Field(ge=0, le=100)
    t_max: float = Field(ge=0, le=100)
    accent_color: str = "#22d3ee"


class PinnedHotspot(BaseModel):
    scene_id: SceneId
    hotspot_id: str
    label: str
    observation: str
    t_pinned: float


class ForceFlashItem(BaseModel):
    id: str
    scene_id: SceneId
    sensory_type: SensoryType
    t_anchor: float = Field(ge=0, le=100)
    text: str
    ghost_actor_role: ActorRole = "insider"
    ghost_x: float = Field(default=0.0, ge=-5.5, le=5.5)
    ghost_z: float = Field(default=0.0, ge=-4.5, le=4.5)
    ghost_pose: ActorPose = "reaching"
    is_overdrive: bool = False


class TruthCaption(BaseModel):
    t_start: float = Field(ge=0, le=100)
    t_end: float = Field(ge=0, le=100)
    text: str


class DialogueTurn(BaseModel):
    question: str
    answer: str


class InternalScene(BaseModel):
    id: SceneId
    title: str
    location_subtitle: str
    island_theme: Literal["watch_shop", "station_alley", "glass_study"]
    summary: str
    victim_name: str
    victim_profile: str
    calling_card_detail: str
    mental_limit_pct: int = Field(ge=0, le=100)
    actors: list[ActorTrack] = Field(min_length=2)
    props: list[PropTrack] = Field(min_length=2)
    hotspots: list[Hotspot] = Field(min_length=2)
    # Server-only secrets until Force Recall or Truth Replay unlock:
    hidden_truth_below_limit: str
    flash_pool: list[ForceFlashItem] = Field(min_length=3)
    truth_replay_keyframes: list[ActorTrack] = Field(default_factory=list)
    truth_captions: list[TruthCaption] = Field(min_length=2)


class InternalSuspect(BaseModel):
    id: SuspectId
    name: str
    role_label: str
    demeanor: str
    public_bio: str
    # Server-only secrets:
    secret_alibi: str
    secret_motive: str
    secret_knowledge: str
    secret_contradiction: str


class GeminiCaseDraft(BaseModel):
    case_title: str
    tagline: str
    calling_card_motif: str
    calling_card_summary: str
    true_target_scene: SceneId
    hidden_truth: str
    mastermind_name: str
    decoy_rationale: str
    scapegoat_true_role: str
    scenes: list[InternalScene] = Field(min_length=3, max_length=3)
    suspects: list[InternalSuspect] = Field(min_length=2, max_length=2)


class InternalCase(BaseModel):
    case_id: str
    case_title: str
    tagline: str
    calling_card_motif: str
    calling_card_summary: str
    true_target_scene: SceneId
    hidden_truth: str
    mastermind_name: str
    decoy_rationale: str
    scapegoat_true_role: str
    scenes: list[InternalScene] = Field(min_length=3, max_length=3)
    suspects: list[InternalSuspect] = Field(min_length=2, max_length=2)
    # Mutable session state:
    strain_remaining: int = 8
    max_strain: int = 8
    flashes_used_by_scene: dict[str, int] = Field(
        default_factory=lambda: {"A": 0, "B": 0, "C": 0}
    )
    pinned_hotspots: list[PinnedHotspot] = Field(default_factory=list)
    revealed_flashes: list[ForceFlashItem] = Field(default_factory=list)
    conversations: dict[str, list[DialogueTurn]] = Field(
        default_factory=lambda: {"salesman": [], "insider": []}
    )
    verdict_attempted: bool = False
    truth_unlocked: bool = False
    last_verdict: VerdictLabel | None = None
    last_score: int | None = None


class ClientScene(BaseModel):
    id: SceneId
    title: str
    location_subtitle: str
    island_theme: Literal["watch_shop", "station_alley", "glass_study"]
    summary: str
    victim_name: str
    victim_profile: str
    calling_card_detail: str
    mental_limit_pct: int
    actors: list[ActorTrack]
    props: list[PropTrack]
    hotspots: list[Hotspot]
    flashes_used: int
    max_flashes: int
    truth_summary: str | None = None
    truth_captions: list[TruthCaption] | None = None


class ClientSuspect(BaseModel):
    id: SuspectId
    name: str
    role_label: str
    demeanor: str
    public_bio: str
    turns_used: int
    max_turns: int
    history: list[DialogueTurn]


class ClientTruthOverview(BaseModel):
    true_target_scene: SceneId
    mastermind_name: str
    hidden_truth: str
    decoy_rationale: str
    scapegoat_true_role: str


class ClientCase(BaseModel):
    case_id: str
    case_title: str
    tagline: str
    calling_card_motif: str
    calling_card_summary: str
    scenes: list[ClientScene]
    suspects: list[ClientSuspect]
    strain_remaining: int
    max_strain: int
    pinned_hotspots: list[PinnedHotspot]
    revealed_flashes: list[ForceFlashItem]
    verdict_attempted: bool
    truth_unlocked: bool
    last_verdict: VerdictLabel | None = None
    last_score: int | None = None
    truth_overview: ClientTruthOverview | None = None


def _lerp(a: float, b: float, alpha: float) -> float:
    return a + (b - a) * alpha


def _lerp_angle(a: float, b: float, alpha: float) -> float:
    diff = ((b - a + 180.0) % 360.0) - 180.0
    return a + diff * alpha


def _clip_actor_track(track: ActorTrack, min_t: float) -> ActorTrack:
    kfs = sorted(track.keyframes, key=lambda k: k.t)
    kept = [k for k in kfs if k.t >= min_t]
    if kept and kept[0].t == min_t:
        boundary = kept
    else:
        before = [k for k in kfs if k.t < min_t]
        if before and kept:
            k0, k1 = before[-1], kept[0]
            span = max(k1.t - k0.t, 1e-6)
            alpha = max(0.0, min(1.0, (min_t - k0.t) / span))
            first = ActorKeyframe(
                t=min_t,
                x=round(_lerp(k0.x, k1.x, alpha), 3),
                z=round(_lerp(k0.z, k1.z, alpha), 3),
                yaw=round(_lerp_angle(k0.yaw, k1.yaw, alpha), 2),
                pose=k1.pose,
            )
            boundary = [first, *kept]
        elif kept:
            boundary = kept
        else:
            last = kfs[-1]
            boundary = [
                last.model_copy(update={"t": min_t}),
                last.model_copy(update={"t": 100.0}),
            ]
    if len(boundary) < 2:
        boundary = [
            boundary[0],
            boundary[0].model_copy(update={"t": 100.0}),
        ]
    return track.model_copy(update={"keyframes": boundary})


def _clip_prop_track(track: PropTrack, min_t: float) -> PropTrack:
    kfs = sorted(track.keyframes, key=lambda k: k.t)
    kept = [k for k in kfs if k.t >= min_t]
    if kept and kept[0].t == min_t:
        boundary = kept
    else:
        before = [k for k in kfs if k.t < min_t]
        if before and kept:
            k0, k1 = before[-1], kept[0]
            span = max(k1.t - k0.t, 1e-6)
            alpha = max(0.0, min(1.0, (min_t - k0.t) / span))
            first = PropKeyframe(
                t=min_t,
                x=round(_lerp(k0.x, k1.x, alpha), 3),
                y=round(_lerp(k0.y, k1.y, alpha), 3),
                z=round(_lerp(k0.z, k1.z, alpha), 3),
                rot_y=round(_lerp_angle(k0.rot_y, k1.rot_y, alpha), 2),
                visible=k1.visible,
                state=k1.state,
            )
            boundary = [first, *kept]
        elif kept:
            boundary = kept
        else:
            last = kfs[-1]
            boundary = [
                last.model_copy(update={"t": min_t}),
                last.model_copy(update={"t": 100.0}),
            ]
    if len(boundary) < 2:
        boundary = [
            boundary[0],
            boundary[0].model_copy(update={"t": 100.0}),
        ]
    return track.model_copy(update={"keyframes": boundary})


def to_client_case(
    case: InternalCase,
    max_flashes_per_scene: int = 3,
    max_interrogation_turns: int = 6,
) -> ClientCase:
    client_scenes: list[ClientScene] = []
    for scene in case.scenes:
        if case.truth_unlocked:
            actors = (
                scene.truth_replay_keyframes
                if scene.truth_replay_keyframes
                else scene.actors
            )
            props = scene.props
            truth_summary = scene.hidden_truth_below_limit
            truth_captions = scene.truth_captions
        else:
            actors = [_clip_actor_track(a, float(scene.mental_limit_pct)) for a in scene.actors]
            props = [_clip_prop_track(p, float(scene.mental_limit_pct)) for p in scene.props]
            truth_summary = None
            truth_captions = None

        client_scenes.append(
            ClientScene(
                id=scene.id,
                title=scene.title,
                location_subtitle=scene.location_subtitle,
                island_theme=scene.island_theme,
                summary=scene.summary,
                victim_name=scene.victim_name,
                victim_profile=scene.victim_profile,
                calling_card_detail=scene.calling_card_detail,
                mental_limit_pct=scene.mental_limit_pct,
                actors=actors,
                props=props,
                hotspots=scene.hotspots,
                flashes_used=case.flashes_used_by_scene.get(scene.id, 0),
                max_flashes=max_flashes_per_scene,
                truth_summary=truth_summary,
                truth_captions=truth_captions,
            )
        )

    client_suspects: list[ClientSuspect] = []
    for suspect in case.suspects:
        history = case.conversations.get(suspect.id, [])
        client_suspects.append(
            ClientSuspect(
                id=suspect.id,
                name=suspect.name,
                role_label=suspect.role_label,
                demeanor=suspect.demeanor,
                public_bio=suspect.public_bio,
                turns_used=len(history),
                max_turns=max_interrogation_turns,
                history=history,
            )
        )

    truth_overview = (
        ClientTruthOverview(
            true_target_scene=case.true_target_scene,
            mastermind_name=case.mastermind_name,
            hidden_truth=case.hidden_truth,
            decoy_rationale=case.decoy_rationale,
            scapegoat_true_role=case.scapegoat_true_role,
        )
        if case.truth_unlocked
        else None
    )

    return ClientCase(
        case_id=case.case_id,
        case_title=case.case_title,
        tagline=case.tagline,
        calling_card_motif=case.calling_card_motif,
        calling_card_summary=case.calling_card_summary,
        scenes=client_scenes,
        suspects=client_suspects,
        strain_remaining=case.strain_remaining,
        max_strain=case.max_strain,
        pinned_hotspots=case.pinned_hotspots,
        revealed_flashes=case.revealed_flashes,
        verdict_attempted=case.verdict_attempted,
        truth_unlocked=case.truth_unlocked,
        last_verdict=case.last_verdict,
        last_score=case.last_score,
        truth_overview=truth_overview,
    )


# --- API Request / Response Contracts ---


class PinHotspotRequest(BaseModel):
    case_id: str
    scene_id: SceneId
    hotspot_id: str


class ForceFlashRequest(BaseModel):
    case_id: str
    scene_id: SceneId


class ForceFlashResponse(BaseModel):
    flash: ForceFlashItem
    case: ClientCase


class InterrogateRequest(BaseModel):
    case_id: str
    suspect_id: SuspectId
    question: str = Field(min_length=1, max_length=220)


class InterrogateResponse(BaseModel):
    suspect_id: SuspectId
    reply: str
    turns_used: int
    max_turns: int
    case: ClientCase


class DeductionRequest(BaseModel):
    case_id: str
    mastermind: str = Field(default="", max_length=400)
    other_victims_reason: str = Field(default="", max_length=500)
    scapegoat_role: str = Field(default="", max_length=400)
    reveal_truth: bool = False


class DeductionPartFeedback(BaseModel):
    mastermind_feedback: str
    decoy_feedback: str
    scapegoat_feedback: str


class GeminiDeductionGrade(BaseModel):
    verdict: VerdictLabel
    score: int = Field(ge=0, le=100)
    critique: str
    part_feedback: DeductionPartFeedback


class GeminiInterrogationReply(BaseModel):
    reply: str = Field(min_length=5, max_length=220)


class VerdictResponse(BaseModel):
    verdict: VerdictLabel
    score: int = Field(ge=0, le=100)
    critique: str
    part_feedback: DeductionPartFeedback
    truth_unlocked: bool
    case: ClientCase
