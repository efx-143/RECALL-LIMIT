"""Self-contained interactive Demo Walkthrough case for RECALL LIMIT.

Provides an instant, zero-API-latency guided tour via POST /api/demo-case
without altering live Gemini generation on POST /api/generate-case.
"""

from __future__ import annotations

from app.schemas import (
    ActorKeyframe,
    ActorTrack,
    DeductionPartFeedback,
    ForceFlashItem,
    GeminiDeductionGrade,
    Hotspot,
    InternalCase,
    InternalScene,
    InternalSuspect,
    PropKeyframe,
    PropTrack,
    TruthCaption,
)


def build_sample_case(case_id: str = "case-demo-001", target_scene: str = "C") -> InternalCase:
    scene_a = InternalScene(
        id="A",
        title="The Corner Watch Shop",
        location_subtitle="Platform Sector 01 — Horology Arcade",
        island_theme="watch_shop",
        summary="A quiet watchmaker found behind a fractured display case. A punched crimson transit stub rests beside a shattered escapement.",
        victim_name="Elias Maren",
        victim_profile="Independent watchmaker who repaired transit chronometers for thirty years.",
        calling_card_detail="Route-04 punched crimson transit stub torn neatly along the upper perforation.",
        mental_limit_pct=64,
        actors=[
            ActorTrack(
                id="detective",
                name="Investigator",
                role="detective",
                accent_color="#22d3ee",
                keyframes=[
                    ActorKeyframe(t=0, x=-3.2, z=2.5, yaw=40, pose="standing"),
                    ActorKeyframe(t=64, x=-2.6, z=2.0, yaw=48, pose="standing"),
                    ActorKeyframe(t=82, x=-2.1, z=1.6, yaw=52, pose="leaning"),
                    ActorKeyframe(t=100, x=-1.9, z=1.55, yaw=55, pose="standing"),
                ],
            ),
            ActorTrack(
                id="victim_a",
                name="Elias Maren",
                role="victim",
                accent_color="#94a3b8",
                keyframes=[
                    ActorKeyframe(t=0, x=0.4, z=-0.95, yaw=180, pose="standing"),
                    ActorKeyframe(t=55, x=0.45, z=-0.8, yaw=160, pose="leaning"),
                    ActorKeyframe(t=64, x=0.5, z=-0.65, yaw=120, pose="fallen"),
                    ActorKeyframe(t=100, x=0.5, z=-0.65, yaw=120, pose="fallen"),
                ],
            ),
            ActorTrack(
                id="salesman_a",
                name="Tomas Vane",
                role="salesman",
                accent_color="#fb923c",
                keyframes=[
                    ActorKeyframe(t=0, x=-2.2, z=-1.8, yaw=90, pose="walking"),
                    ActorKeyframe(t=42, x=-1.4, z=-1.2, yaw=110, pose="clutching_head"),
                    ActorKeyframe(t=64, x=-1.0, z=-0.8, yaw=120, pose="clutching_head"),
                    ActorKeyframe(t=80, x=-2.1, z=0.4, yaw=200, pose="walking"),
                    ActorKeyframe(t=100, x=-2.9, z=0.7, yaw=215, pose="standing"),
                ],
            ),
        ],
        props=[
            PropTrack(
                id="card_a",
                label="Crimson Transit Stub",
                kind="calling_card",
                accent_color="#ef4444",
                keyframes=[
                    PropKeyframe(t=0, x=1.5, y=0.72, z=-1.5, rot_y=0, visible=True, state="held"),
                    PropKeyframe(t=58, x=1.4, y=0.65, z=-0.8, rot_y=24, visible=True, state="held"),
                    PropKeyframe(t=64, x=1.2, y=0.04, z=-0.2, rot_y=42, visible=True, state="dropped"),
                    PropKeyframe(t=100, x=1.2, y=0.04, z=-0.2, rot_y=42, visible=True, state="rest"),
                ],
            ),
            PropTrack(
                id="clock_a",
                label="Wall Regulator Clock",
                kind="clock",
                accent_color="#fb923c",
                keyframes=[
                    PropKeyframe(t=0, x=0.0, y=1.8, z=-2.85, rot_y=0, visible=True, state="running"),
                    PropKeyframe(t=64, x=0.0, y=1.8, z=-2.85, rot_y=0, visible=True, state="stopped"),
                    PropKeyframe(t=100, x=0.0, y=1.8, z=-2.85, rot_y=0, visible=True, state="stopped"),
                ],
            ),
            PropTrack(
                id="cup_a",
                label="Porcelain Tea Cup",
                kind="cup",
                accent_color="#22d3ee",
                keyframes=[
                    PropKeyframe(t=0, x=0.6, y=0.92, z=0.55, rot_y=0, visible=True, state="upright"),
                    PropKeyframe(t=60, x=0.82, y=0.92, z=0.65, rot_y=85, visible=True, state="tipped"),
                    PropKeyframe(t=100, x=0.95, y=0.03, z=0.88, rot_y=140, visible=True, state="fallen"),
                ],
            ),
        ],
        hotspots=[
            Hotspot(
                id="hs_a_card",
                label="Crimson Transit Stub",
                observation="The route stub was punched six hours before the shop clock stopped—dry ink, crisp fold.",
                x=1.2,
                z=-0.2,
                t_min=64,
                t_max=100,
                accent_color="#ef4444",
            ),
            Hotspot(
                id="hs_a_clock",
                label="Stopped Wall Clock",
                observation="Hands jammed at 10:14 after a sudden surge; faint dust marks sit beneath the hinge.",
                x=0.0,
                z=-2.1,
                t_min=64,
                t_max=100,
                accent_color="#fb923c",
            ),
            Hotspot(
                id="hs_a_cup",
                label="Spilled Tea Cup",
                observation="Only one cup rests on the counter, still lukewarm near the shattered bezel.",
                x=0.95,
                z=0.88,
                t_min=70,
                t_max=100,
                accent_color="#22d3ee",
            ),
        ],
        hidden_truth_below_limit="A gloved courier slipped in through the rear glass hatch, struck Elias before 10:14, and planted the stub directly beside Tomas while he stumbled through a blackout.",
        flash_pool=[
            ForceFlashItem(
                id="fl_a_1",
                scene_id="A",
                sensory_type="SOUND",
                t_anchor=48,
                text="Brass gears snap twice, then leather gloves tap against smoked glass.",
                ghost_actor_role="insider",
                ghost_x=1.4,
                ghost_z=-1.3,
                ghost_pose="reaching",
            ),
            ForceFlashItem(
                id="fl_a_2",
                scene_id="A",
                sensory_type="FRAGMENT_DIALOGUE",
                t_anchor=34,
                text="'Keep the pattern clean. Nobody checks a watchmaker once the stub is down.'",
                ghost_actor_role="insider",
                ghost_x=1.2,
                ghost_z=-0.4,
                ghost_pose="leaning",
            ),
            ForceFlashItem(
                id="fl_a_3",
                scene_id="A",
                sensory_type="VISUAL_GLIMPSE",
                t_anchor=22,
                text="A crimson pocket-square catches the cyan doorway cone right as Tomas drops to one knee.",
                ghost_actor_role="salesman",
                ghost_x=-1.3,
                ghost_z=-1.0,
                ghost_pose="clutching_head",
            ),
        ],
        truth_replay_keyframes=[
            ActorTrack(
                id="insider_a_truth",
                name="Martin Solen",
                role="insider",
                accent_color="#ef4444",
                keyframes=[
                    ActorKeyframe(t=0, x=2.6, z=-2.2, yaw=220, pose="walking"),
                    ActorKeyframe(t=32, x=1.2, z=-0.9, yaw=215, pose="reaching"),
                    ActorKeyframe(t=54, x=1.2, z=-0.3, yaw=180, pose="leaning"),
                    ActorKeyframe(t=64, x=2.5, z=-1.8, yaw=45, pose="walking"),
                    ActorKeyframe(t=100, x=3.8, z=-2.6, yaw=45, pose="standing"),
                ],
            ),
            ActorTrack(
                id="victim_a",
                name="Elias Maren",
                role="victim",
                accent_color="#94a3b8",
                keyframes=[
                    ActorKeyframe(t=0, x=0.4, z=-0.95, yaw=180, pose="standing"),
                    ActorKeyframe(t=40, x=0.45, z=-0.8, yaw=130, pose="reaching"),
                    ActorKeyframe(t=52, x=0.5, z=-0.65, yaw=120, pose="fallen"),
                    ActorKeyframe(t=100, x=0.5, z=-0.65, yaw=120, pose="fallen"),
                ],
            ),
            ActorTrack(
                id="salesman_a",
                name="Tomas Vane",
                role="salesman",
                accent_color="#fb923c",
                keyframes=[
                    ActorKeyframe(t=0, x=-3.1, z=-2.0, yaw=90, pose="walking"),
                    ActorKeyframe(t=44, x=-1.4, z=-1.1, yaw=120, pose="clutching_head"),
                    ActorKeyframe(t=72, x=-2.0, z=0.2, yaw=200, pose="walking"),
                    ActorKeyframe(t=100, x=-2.9, z=0.7, yaw=215, pose="standing"),
                ],
            ),
        ],
        truth_captions=[
            TruthCaption(t_start=0, t_end=35, text="10:08 PM — Martin enters from the rear service hatch, unseen by the doorway camera."),
            TruthCaption(t_start=35, t_end=60, text="10:12 PM — He stages the decoy murder first so the route-stub pattern looks random."),
            TruthCaption(t_start=60, t_end=100, text="10:14 PM — Tomas stumbles in mid-blackout, inheriting a crime he never committed."),
        ],
    )

    scene_b = InternalScene(
        id="B",
        title="The Elevated Station Alley",
        location_subtitle="Transit Spine 02 — Rain Shelter Concourse",
        island_theme="station_alley",
        summary="A night dispatcher collapsed beside glowing transit turnstiles under an amber streetlamp.",
        victim_name="Nolan Reyes",
        victim_profile="Late-shift fare inspector who logged irregular keycard passes.",
        calling_card_detail="Identical crimson route stub wedged neatly beneath the bench leg.",
        mental_limit_pct=47,
        actors=[
            ActorTrack(
                id="detective",
                name="Investigator",
                role="detective",
                accent_color="#22d3ee",
                keyframes=[
                    ActorKeyframe(t=0, x=-3.8, z=2.3, yaw=40, pose="standing"),
                    ActorKeyframe(t=47, x=-2.4, z=1.9, yaw=50, pose="standing"),
                    ActorKeyframe(t=78, x=-1.8, z=1.6, yaw=60, pose="leaning"),
                    ActorKeyframe(t=100, x=-1.4, z=1.4, yaw=70, pose="standing"),
                ],
            ),
            ActorTrack(
                id="victim_b",
                name="Nolan Reyes",
                role="victim",
                accent_color="#94a3b8",
                keyframes=[
                    ActorKeyframe(t=0, x=0.8, z=-0.9, yaw=180, pose="walking"),
                    ActorKeyframe(t=38, x=0.6, z=-0.4, yaw=140, pose="standing"),
                    ActorKeyframe(t=47, x=0.4, z=-0.2, yaw=100, pose="fallen"),
                    ActorKeyframe(t=100, x=0.4, z=-0.2, yaw=100, pose="fallen"),
                ],
            ),
            ActorTrack(
                id="salesman_b",
                name="Tomas Vane",
                role="salesman",
                accent_color="#fb923c",
                keyframes=[
                    ActorKeyframe(t=0, x=-2.0, z=-1.3, yaw=85, pose="walking"),
                    ActorKeyframe(t=30, x=-1.5, z=-0.8, yaw=100, pose="clutching_head"),
                    ActorKeyframe(t=47, x=-1.1, z=-0.3, yaw=110, pose="clutching_head"),
                    ActorKeyframe(t=78, x=-1.9, z=0.6, yaw=200, pose="walking"),
                    ActorKeyframe(t=100, x=-2.6, z=0.8, yaw=210, pose="clutching_head"),
                ],
            ),
        ],
        props=[
            PropTrack(
                id="card_b",
                label="Crimson Transit Stub",
                kind="calling_card",
                accent_color="#ef4444",
                keyframes=[
                    PropKeyframe(t=0, x=1.5, y=0.05, z=-1.6, rot_y=15, visible=True, state="hidden"),
                    PropKeyframe(t=47, x=1.1, y=0.04, z=-0.1, rot_y=18, visible=True, state="planted"),
                    PropKeyframe(t=100, x=1.1, y=0.04, z=-0.1, rot_y=18, visible=True, state="planted"),
                ],
            ),
            PropTrack(
                id="briefcase_b",
                label="Worn Sample Satchel",
                kind="briefcase",
                accent_color="#fb923c",
                keyframes=[
                    PropKeyframe(t=0, x=-1.9, y=0.0, z=-1.1, rot_y=20, visible=True, state="carried"),
                    PropKeyframe(t=47, x=-1.3, y=0.0, z=-0.2, rot_y=45, visible=True, state="dropped"),
                    PropKeyframe(t=100, x=-1.3, y=0.0, z=-0.2, rot_y=45, visible=True, state="dropped"),
                ],
            ),
            PropTrack(
                id="turnstile_b",
                label="Gate 02 Turnstile",
                kind="turnstile",
                accent_color="#22d3ee",
                keyframes=[
                    PropKeyframe(t=0, x=-0.9, y=0.0, z=-2.2, rot_y=0, visible=True, state="locked"),
                    PropKeyframe(t=47, x=-0.9, y=0.0, z=-2.2, rot_y=0, visible=True, state="alert"),
                    PropKeyframe(t=100, x=-0.9, y=0.0, z=-2.2, rot_y=0, visible=True, state="alert"),
                ],
            ),
        ],
        hotspots=[
            Hotspot(
                id="hs_b_card",
                label="Wedged Calling Card",
                observation="Tucked intentionally beneath the bench leg—away from wind and rainwater.",
                x=1.1,
                z=-0.1,
                t_min=47,
                t_max=100,
                accent_color="#ef4444",
            ),
            Hotspot(
                id="hs_b_satchel",
                label="Spilled Satchel",
                observation="Tomas's migraine medication bottle is missing two capsules and sits open beside a dry route map.",
                x=-1.3,
                z=-0.2,
                t_min=47,
                t_max=100,
                accent_color="#fb923c",
            ),
            Hotspot(
                id="hs_b_gate",
                label="Turnstile Override Log",
                observation="An executive glass-tower pass bypassed the turnstile buzzer minutes before the alarm.",
                x=-0.9,
                z=-2.0,
                t_min=52,
                t_max=100,
                accent_color="#22d3ee",
            ),
        ],
        hidden_truth_below_limit="Tomas suffers a severe induced blackout under the flickering shelter light while Martin uses his executive pass to slip past the turnstile and stage the second decoy victim.",
        flash_pool=[
            ForceFlashItem(
                id="fl_b_1",
                scene_id="B",
                sensory_type="PHYSICAL_TELL",
                t_anchor=32,
                text="Tomas claws at both temples as the amber lamp hums violently—his satchel spills empty.",
                ghost_actor_role="salesman",
                ghost_x=-1.3,
                ghost_z=-0.3,
                ghost_pose="clutching_head",
            ),
            ForceFlashItem(
                id="fl_b_2",
                scene_id="B",
                sensory_type="SOUND",
                t_anchor=24,
                text="A sharp executive keycard chime unlocks the turnstile just behind the victim.",
                ghost_actor_role="insider",
                ghost_x=-0.8,
                ghost_z=-1.6,
                ghost_pose="walking",
            ),
            ForceFlashItem(
                id="fl_b_3",
                scene_id="B",
                sensory_type="FRAGMENT_DIALOGUE",
                t_anchor=16,
                text="'I don't know how I got to the bench... the white light swallowed the whole hour.'",
                ghost_actor_role="salesman",
                ghost_x=-1.2,
                ghost_z=-0.1,
                ghost_pose="clutching_head",
            ),
        ],
        truth_replay_keyframes=[
            ActorTrack(
                id="insider_b_truth",
                name="Martin Solen",
                role="insider",
                accent_color="#ef4444",
                keyframes=[
                    ActorKeyframe(t=0, x=-0.8, z=-2.5, yaw=180, pose="walking"),
                    ActorKeyframe(t=26, x=0.9, z=-0.9, yaw=165, pose="reaching"),
                    ActorKeyframe(t=42, x=1.2, z=-0.1, yaw=200, pose="leaning"),
                    ActorKeyframe(t=47, x=2.3, z=-1.3, yaw=40, pose="walking"),
                    ActorKeyframe(t=100, x=3.6, z=-2.2, yaw=40, pose="standing"),
                ],
            ),
            ActorTrack(
                id="victim_b",
                name="Nolan Reyes",
                role="victim",
                accent_color="#94a3b8",
                keyframes=[
                    ActorKeyframe(t=0, x=0.8, z=-0.9, yaw=180, pose="walking"),
                    ActorKeyframe(t=28, x=0.6, z=-0.4, yaw=140, pose="standing"),
                    ActorKeyframe(t=36, x=0.4, z=-0.2, yaw=100, pose="fallen"),
                    ActorKeyframe(t=100, x=0.4, z=-0.2, yaw=100, pose="fallen"),
                ],
            ),
            ActorTrack(
                id="salesman_b",
                name="Tomas Vane",
                role="salesman",
                accent_color="#fb923c",
                keyframes=[
                    ActorKeyframe(t=0, x=-2.4, z=-1.6, yaw=80, pose="walking"),
                    ActorKeyframe(t=34, x=-1.3, z=-0.4, yaw=110, pose="clutching_head"),
                    ActorKeyframe(t=100, x=-2.6, z=0.8, yaw=210, pose="clutching_head"),
                ],
            ),
        ],
        truth_captions=[
            TruthCaption(t_start=0, t_end=30, text="11:02 PM — Martin swipes an executive pass through Gate 02 while the alley drains of commuters."),
            TruthCaption(t_start=30, t_end=50, text="11:05 PM — Tomas's spiked tonic triggers a blackout; he never touches Nolan Reyes."),
            TruthCaption(t_start=50, t_end=100, text="11:09 PM — The second decoy stub cements the illusion of a roaming transit killer."),
        ],
    )

    scene_c = InternalScene(
        id="C",
        title="The Glass Penthouse Study",
        location_subtitle="Executive Tower 19 — Private Archive",
        island_theme="glass_study",
        summary="Wealthy rail financier Victor Solen lies behind a mahogany desk. A third crimson stub sits atop an open audit ledger.",
        victim_name="Victor Solen",
        victim_profile="Controlling chairman about to cut his co-partner Martin out of the rail trust.",
        calling_card_detail="Crimson route stub laid flat on wet dark ledger ink—yet its underside is spotless.",
        mental_limit_pct=30,
        actors=[
            ActorTrack(
                id="detective",
                name="Investigator",
                role="detective",
                accent_color="#22d3ee",
                keyframes=[
                    ActorKeyframe(t=0, x=-3.6, z=2.5, yaw=35, pose="standing"),
                    ActorKeyframe(t=30, x=-2.6, z=2.0, yaw=45, pose="standing"),
                    ActorKeyframe(t=65, x=-2.0, z=1.5, yaw=55, pose="leaning"),
                    ActorKeyframe(t=100, x=-1.5, z=1.4, yaw=60, pose="standing"),
                ],
            ),
            ActorTrack(
                id="victim_c",
                name="Victor Solen",
                role="victim",
                accent_color="#94a3b8",
                keyframes=[
                    ActorKeyframe(t=0, x=-1.75, z=-0.9, yaw=180, pose="standing"),
                    ActorKeyframe(t=26, x=-1.75, z=0.35, yaw=155, pose="reaching"),
                    ActorKeyframe(t=30, x=-1.75, z=0.75, yaw=70, pose="fallen"),
                    ActorKeyframe(t=100, x=-1.75, z=0.75, yaw=70, pose="fallen"),
                ],
            ),
            ActorTrack(
                id="insider_c",
                name="Martin Solen",
                role="insider",
                accent_color="#ef4444",
                keyframes=[
                    ActorKeyframe(t=0, x=1.85, z=-1.3, yaw=230, pose="walking"),
                    ActorKeyframe(t=30, x=1.65, z=-0.2, yaw=240, pose="leaning"),
                    ActorKeyframe(t=68, x=2.0, z=0.65, yaw=255, pose="standing"),
                    ActorKeyframe(t=100, x=1.9, z=1.35, yaw=240, pose="standing"),
                ],
            ),
        ],
        props=[
            PropTrack(
                id="card_c",
                label="Clean Crimson Stub",
                kind="calling_card",
                accent_color="#ef4444",
                keyframes=[
                    PropKeyframe(t=0, x=1.9, y=0.95, z=-1.2, rot_y=0, visible=False, state="pocket"),
                    PropKeyframe(t=30, x=0.5, y=0.96, z=-0.25, rot_y=12, visible=True, state="planted"),
                    PropKeyframe(t=100, x=0.5, y=0.96, z=-0.25, rot_y=12, visible=True, state="planted"),
                ],
            ),
            PropTrack(
                id="ledger_c",
                label="Rail Trust Audit Ledger",
                kind="ledger",
                accent_color="#22c55e",
                keyframes=[
                    PropKeyframe(t=0, x=0.0, y=0.92, z=-0.3, rot_y=0, visible=True, state="open"),
                    PropKeyframe(t=30, x=0.18, y=0.92, z=-0.25, rot_y=-8, visible=True, state="smeared"),
                    PropKeyframe(t=100, x=0.18, y=0.92, z=-0.25, rot_y=-8, visible=True, state="smeared"),
                ],
            ),
            PropTrack(
                id="lamp_c",
                label="Teal Banker's Lamp",
                kind="lamp",
                accent_color="#22d3ee",
                keyframes=[
                    PropKeyframe(t=0, x=-0.95, y=0.92, z=-0.3, rot_y=20, visible=True, state="on"),
                    PropKeyframe(t=30, x=-0.95, y=0.92, z=-0.3, rot_y=20, visible=True, state="flicker"),
                    PropKeyframe(t=100, x=-0.95, y=0.92, z=-0.3, rot_y=20, visible=True, state="on"),
                ],
            ),
        ],
        hotspots=[
            Hotspot(
                id="hs_c_card",
                label="Spotless Calling Card",
                observation="The crimson stub sits atop wet ink—yet the underside is completely clean, proving it was placed minutes AFTER the struggle.",
                x=0.5,
                z=-0.25,
                t_min=30,
                t_max=100,
                accent_color="#ef4444",
            ),
            Hotspot(
                id="hs_c_ledger",
                label="Revised Trust Ledger",
                observation="Final entry strips Martin Solen of signing authority effective midnight.",
                x=0.0,
                z=-0.3,
                t_min=30,
                t_max=100,
                accent_color="#22c55e",
            ),
            Hotspot(
                id="hs_c_glass",
                label="Inner Latch Lock",
                observation="The penthouse glass door bolts only from the inside—no outsider forced entry.",
                x=2.3,
                z=-0.8,
                t_min=35,
                t_max=100,
                accent_color="#a855f7",
            ),
        ],
        hidden_truth_below_limit="Scene C was the true target murder. Martin argued with Victor over the trust ledger, struck him when he refused to stop the audit, then planted the third crimson stub after the ink dried.",
        flash_pool=[
            ForceFlashItem(
                id="fl_c_1",
                scene_id="C",
                sensory_type="FRAGMENT_DIALOGUE",
                t_anchor=21,
                text="'If that ledger goes to the board at midnight, neither of us keeps the tower, Victor.'",
                ghost_actor_role="insider",
                ghost_x=1.0,
                ghost_z=-0.7,
                ghost_pose="reaching",
            ),
            ForceFlashItem(
                id="fl_c_2",
                scene_id="C",
                sensory_type="VISUAL_GLIMPSE",
                t_anchor=14,
                text="A gloved hand waits until the ink sheen dulls—then lowers the third crimson stub softly onto the ledger.",
                ghost_actor_role="insider",
                ghost_x=0.6,
                ghost_z=-0.2,
                ghost_pose="leaning",
            ),
            ForceFlashItem(
                id="fl_c_3",
                scene_id="C",
                sensory_type="SOUND",
                t_anchor=8,
                text="The inner latch clicks shut from the study side. Nobody else ever rode the elevator up.",
                ghost_actor_role="insider",
                ghost_x=2.0,
                ghost_z=-1.0,
                ghost_pose="standing",
            ),
        ],
        truth_replay_keyframes=[
            ActorTrack(
                id="insider_c_truth",
                name="Martin Solen",
                role="insider",
                accent_color="#ef4444",
                keyframes=[
                    ActorKeyframe(t=0, x=1.85, z=-1.3, yaw=215, pose="walking"),
                    ActorKeyframe(t=14, x=1.65, z=-0.2, yaw=230, pose="reaching"),
                    ActorKeyframe(t=24, x=1.8, z=0.3, yaw=210, pose="leaning"),
                    ActorKeyframe(t=30, x=2.0, z=0.65, yaw=240, pose="leaning"),
                    ActorKeyframe(t=100, x=1.9, z=1.35, yaw=240, pose="standing"),
                ],
            ),
            ActorTrack(
                id="victim_c",
                name="Victor Solen",
                role="victim",
                accent_color="#94a3b8",
                keyframes=[
                    ActorKeyframe(t=0, x=-1.75, z=-0.9, yaw=180, pose="standing"),
                    ActorKeyframe(t=16, x=-1.75, z=0.35, yaw=150, pose="reaching"),
                    ActorKeyframe(t=22, x=-1.75, z=0.75, yaw=70, pose="fallen"),
                    ActorKeyframe(t=100, x=-1.75, z=0.75, yaw=70, pose="fallen"),
                ],
            ),
            ActorTrack(
                id="detective",
                name="Investigator",
                role="detective",
                accent_color="#22d3ee",
                keyframes=[
                    ActorKeyframe(t=0, x=-3.6, z=2.5, yaw=35, pose="standing"),
                    ActorKeyframe(t=100, x=-1.5, z=1.4, yaw=60, pose="standing"),
                ],
            ),
        ],
        truth_captions=[
            TruthCaption(t_start=0, t_end=26, text="11:41 PM — Martin confronts Victor over the midnight audit ledger that ends his partnership."),
            TruthCaption(t_start=26, t_end=58, text="11:44 PM — Only after the struggle ends does he plant the dry crimson stub to match the decoys."),
            TruthCaption(t_start=58, t_end=100, text="11:52 PM — Two innocent men died solely to bury this single penthouse murder in noise."),
        ],
    )

    return InternalCase(
        case_id=case_id,
        case_title="The Crimson Stub Pattern",
        tagline="Three floating islands. One real murder buried beneath two staged echoes.",
        calling_card_motif="Punched Crimson Route-04 Transit Stub",
        calling_card_summary="Each victim was left with a torn crimson transit ticket—suggesting a random nocturnal killer along the elevated line.",
        true_target_scene=target_scene,  # type: ignore[arg-type]
        hidden_truth="Martin Solen murdered his partner Victor in the Glass Penthouse Study (Scene C) to stop the midnight trust audit, then staged Scenes A and B with identical transit stubs to frame the blackout-prone salesman Tomas Vane.",
        mastermind_name="Martin Solen (the Insider)",
        decoy_rationale="Scenes A and B were staged decoys designed to manufacture a fake serial-killer pattern so investigators would overlook Martin's motive in Scene C.",
        scapegoat_true_role="Tomas Vane was an innocent blackout-prone scapegoat lured near the decoy scenes so the transit stubs would point to him.",
        scenes=[scene_a, scene_b, scene_c],
        suspects=[
            InternalSuspect(
                id="salesman",
                name="Tomas Vane",
                role_label="Travelling Salesman",
                demeanor="Breathless, exhausted, terrified of the gaps in his own memory.",
                public_bio="Sells sample watch springs along the elevated line. Reported severe blackouts on the night of the murders.",
                secret_alibi="He walked near both decoy sites because someone paid for his late-night route bookings.",
                secret_motive="None against any victim; desperately protecting his missing-time medical records.",
                secret_knowledge="A faint smell of cedar cologne and a metallic keycard chime echoed right before his alley blackout.",
                secret_contradiction="His route tickets were pre-punched by someone else hours earlier.",
            ),
            InternalSuspect(
                id="insider",
                name="Martin Solen",
                role_label="Executive Partner & Heir",
                demeanor="Composed, icy precision, measured pauses behind dark lenses.",
                public_bio="Co-director of the Solen Rail Trust and closest associate to Victor Solen.",
                secret_alibi="Claims he remained locked in the lower conference lounge all evening.",
                secret_motive="Victor was signing a midnight audit ledger cutting him entirely out of the trust.",
                secret_knowledge="He planted dry Route-04 stubs after murdering Victor and used his executive pass at Gate 02.",
                secret_contradiction="The crimson stub in Scene C had a spotless underside sitting on wet ledger ink, and the door bolted from inside.",
            ),
        ],
    )


def demo_interrogate_reply(suspect: InternalSuspect, question: str) -> str:
    q = question.lower()
    if suspect.id == "salesman":
        if any(k in q for k in ("stub", "card", "ticket", "route")):
            return "Someone pre-punched those crimson stubs hours before I got off the train. The ink was already bone-dry when I woke."
        if any(k in q for k in ("blackout", "lamp", "light", "head", "tonic")):
            return "My head split open right under the amber shelter lamp. White light swallowed a whole hour—I never touched Nolan."
        if any(k in q for k in ("door", "glass", "hear", "cologne", "chime")):
            return "Right before everything went dark I heard a sharp keycard chime and caught a hint of cedar cologne behind the glass."
        return "My memory keeps tearing off at the same moment. Someone lured me near those islands so the stubs would point straight at me."

    # Insider (Martin Solen)
    if any(k in q for k in ("stub", "card", "ink", "clean", "spotless")):
        return "If the third stub sat clean over wet ledger ink, perhaps your memory slipped in the glare. I stayed downstairs all night."
    if any(k in q for k in ("ledger", "audit", "trust", "motive", "victor")):
        return "Victor drafted dramatic memos every quarter. Even if midnight changed signing authority, nobody stages two alley murders over paper."
    if any(k in q for k in ("door", "lock", "latch", "bolt", "pass", "gate", "turnstile")):
        return "Executive passes log automatically—and the study glass bolts strictly from inside. Ask how a stranger supposedly forced it."
    return "You are chasing shadows across three platforms. Bring real proof tying me to that study before accusing a founding partner."


def demo_evaluate_deduction(
    mastermind: str,
    other_victims_reason: str,
    scapegoat_role: str,
) -> GeminiDeductionGrade:
    text = f"{mastermind} {other_victims_reason} {scapegoat_role}".lower()
    score = 0
    if any(k in text for k in ("martin", "insider", "partner", "heir", "solen")):
        score += 40
    if any(k in text for k in ("decoy", "hide", "pattern", "cover", "distract", "staged", "noise")):
        score += 35
    if any(k in text for k in ("scapegoat", "frame", "blackout", "tomas", "patsy", "innocent")):
        score += 25

    if score >= 72:
        verdict = "CASE CLOSED"
    elif score >= 40:
        verdict = "PARTIAL TRUTH"
    else:
        verdict = "COLD CASE"

    return GeminiDeductionGrade(
        verdict=verdict,
        score=score,
        critique="Sharp deduction. Every decoy echo collapses the moment you look at the dry stub in Scene C.",
        part_feedback=DeductionPartFeedback(
            mastermind_feedback="Martin Solen used the executive pass and staged the study lock.",
            decoy_feedback="Elias and Nolan were decoy murders built to disguise the audit motive.",
            scapegoat_feedback="Tomas Vane was drugged into blackouts and framed as the lone killer.",
        ),
    )
