export type SceneId = "A" | "B" | "C";
export type SuspectId = "salesman" | "insider";
export type SensoryType = "SOUND" | "FRAGMENT_DIALOGUE" | "VISUAL_GLIMPSE" | "PHYSICAL_TELL";
export type ActorRole = "detective" | "salesman" | "insider" | "victim";
export type ActorPose = "standing" | "leaning" | "reaching" | "clutching_head" | "walking" | "fallen";
export type PropKind =
  | "calling_card"
  | "cup"
  | "clock"
  | "briefcase"
  | "ledger"
  | "lamp"
  | "turnstile"
  | "glass_shard";
export type VerdictLabel = "CASE CLOSED" | "PARTIAL TRUTH" | "COLD CASE";

export interface ActorKeyframe {
  t: number;
  x: number;
  z: number;
  yaw: number;
  pose: ActorPose;
}

export interface ActorTrack {
  id: string;
  name: string;
  role: ActorRole;
  accent_color: string;
  keyframes: ActorKeyframe[];
}

export interface PropKeyframe {
  t: number;
  x: number;
  y: number;
  z: number;
  rot_y: number;
  visible: boolean;
  state: string;
}

export interface PropTrack {
  id: string;
  label: string;
  kind: PropKind;
  accent_color: string;
  keyframes: PropKeyframe[];
}

export interface Hotspot {
  id: string;
  label: string;
  observation: string;
  x: number;
  z: number;
  t_min: number;
  t_max: number;
  accent_color: string;
}

export interface PinnedHotspot {
  scene_id: SceneId;
  hotspot_id: string;
  label: string;
  observation: string;
  t_pinned: number;
}

export interface ForceFlashItem {
  id: string;
  scene_id: SceneId;
  sensory_type: SensoryType;
  t_anchor: number;
  text: string;
  ghost_actor_role: ActorRole;
  ghost_x: number;
  ghost_z: number;
  ghost_pose: ActorPose;
  is_overdrive: boolean;
}

export interface TruthCaption {
  t_start: number;
  t_end: number;
  text: string;
}

export interface DialogueTurn {
  question: string;
  answer: string;
}

export interface ClientScene {
  id: SceneId;
  title: string;
  location_subtitle: string;
  island_theme: "watch_shop" | "station_alley" | "glass_study";
  summary: string;
  victim_name: string;
  victim_profile: string;
  calling_card_detail: string;
  mental_limit_pct: number;
  actors: ActorTrack[];
  props: PropTrack[];
  hotspots: Hotspot[];
  flashes_used: number;
  max_flashes: number;
  truth_summary: string | null;
  truth_captions: TruthCaption[] | null;
}

export interface ClientSuspect {
  id: SuspectId;
  name: string;
  role_label: string;
  demeanor: string;
  public_bio: string;
  turns_used: number;
  max_turns: number;
  history: DialogueTurn[];
}

export interface ClientTruthOverview {
  true_target_scene: SceneId;
  mastermind_name: string;
  hidden_truth: string;
  decoy_rationale: string;
  scapegoat_true_role: string;
}

export interface ClientCase {
  case_id: string;
  case_title: string;
  tagline: string;
  calling_card_motif: string;
  calling_card_summary: string;
  scenes: ClientScene[];
  suspects: ClientSuspect[];
  strain_remaining: number;
  max_strain: number;
  pinned_hotspots: PinnedHotspot[];
  revealed_flashes: ForceFlashItem[];
  verdict_attempted: boolean;
  truth_unlocked: boolean;
  last_verdict: VerdictLabel | null;
  last_score: number | null;
  truth_overview: ClientTruthOverview | null;
}

export interface HealthResponse {
  status: string;
  gemini_configured: boolean;
  model: string;
  store: string;
}

export interface ForceFlashResponse {
  flash: ForceFlashItem;
  case: ClientCase;
}

export interface InterrogateResponse {
  suspect_id: SuspectId;
  reply: string;
  turns_used: number;
  max_turns: number;
  case: ClientCase;
}

export interface DeductionPartFeedback {
  mastermind_feedback: string;
  decoy_feedback: string;
  scapegoat_feedback: string;
}

export interface VerdictResponse {
  verdict: VerdictLabel;
  score: number;
  critique: string;
  part_feedback: DeductionPartFeedback;
  truth_unlocked: boolean;
  case: ClientCase;
}
