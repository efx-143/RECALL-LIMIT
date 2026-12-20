from __future__ import annotations

import json
import re
from app.schemas import InternalCase

IP_DENYLIST_PATTERN = re.compile(
    r"\b("
    r"agatha|christie|poirot|hercule|hastings|japp|abc\s*murders|cust|"
    r"ascher|barnard|clarke|carmichael|doncaster|andover|bexhill|churston|"
    r"sherlock|holmes|watson|moriarty|marple|timelie|columbo|benoit\s*blanc"
    r")\b",
    re.IGNORECASE,
)

LIMIT_BOUNDS: dict[str, tuple[int, int]] = {
    "A": (60, 68),
    "B": (43, 51),
    "C": (26, 34),
}

VALID_SENSORY_TYPES = {"SOUND", "FRAGMENT_DIALOGUE", "VISUAL_GLIMPSE", "PHYSICAL_TELL"}


def validate_internal_case(case: InternalCase) -> list[str]:
    errors: list[str] = []

    if len(case.scenes) != 3:
        errors.append(f"Expected 3 scenes, got {len(case.scenes)}.")
        return errors

    scene_ids = [s.id for s in case.scenes]
    if scene_ids != ["A", "B", "C"]:
        errors.append(f"Scenes must be ordered ['A', 'B', 'C'], got {scene_ids}.")

    if case.true_target_scene not in {"A", "B", "C"}:
        errors.append(f"Invalid true_target_scene: {case.true_target_scene}.")

    limits: dict[str, int] = {}
    for scene in case.scenes:
        lo, hi = LIMIT_BOUNDS[scene.id]
        limits[scene.id] = scene.mental_limit_pct
        if not (lo <= scene.mental_limit_pct <= hi):
            errors.append(
                f"Scene {scene.id} mental_limit_pct={scene.mental_limit_pct} out of bounds [{lo}, {hi}]."
            )

        if len(scene.hotspots) < 2:
            errors.append(f"Scene {scene.id} must have at least 2 hotspots.")
        for hs in scene.hotspots:
            if not (scene.mental_limit_pct <= hs.t_min <= hs.t_max <= 100):
                errors.append(
                    f"Hotspot {hs.id} window [{hs.t_min}, {hs.t_max}] must lie within [{scene.mental_limit_pct}, 100]."
                )
            if not (-5.5 <= hs.x <= 5.5 and -4.5 <= hs.z <= 4.5):
                errors.append(f"Hotspot {hs.id} coordinates ({hs.x}, {hs.z}) out of bounds.")

        if len(scene.flash_pool) < 3:
            errors.append(f"Scene {scene.id} must have at least 3 flash_pool items.")
        for fl in scene.flash_pool:
            if fl.sensory_type not in VALID_SENSORY_TYPES:
                errors.append(f"Flash {fl.id} invalid sensory_type: {fl.sensory_type}.")
            if fl.scene_id != scene.id:
                errors.append(f"Flash {fl.id} scene_id mismatch ({fl.scene_id} != {scene.id}).")
            if not (0 <= fl.t_anchor <= 100):
                errors.append(f"Flash {fl.id} t_anchor out of [0, 100].")

        for actor in scene.actors:
            for kf in actor.keyframes:
                if not (-5.5 <= kf.x <= 5.5 and -4.5 <= kf.z <= 4.5):
                    errors.append(
                        f"Actor {actor.id} in scene {scene.id} out of bounds at t={kf.t}."
                    )
        for prop in scene.props:
            for kf in prop.keyframes:
                if not (-5.5 <= kf.x <= 5.5 and -4.5 <= kf.z <= 4.5):
                    errors.append(
                        f"Prop {prop.id} in scene {scene.id} out of bounds at t={kf.t}."
                    )

    if {"A", "B", "C"}.issubset(limits.keys()):
        if not (limits["A"] > limits["B"] > limits["C"]):
            errors.append(
                f"Mental limits must strictly descend A > B > C, got {limits}."
            )
        if limits["A"] - limits["B"] < 12:
            errors.append(
                f"Gap between Scene A ({limits['A']}) and B ({limits['B']}) must be >= 12."
            )
        if limits["B"] - limits["C"] < 12:
            errors.append(
                f"Gap between Scene B ({limits['B']}) and C ({limits['C']}) must be >= 12."
            )

    suspect_ids = {s.id for s in case.suspects}
    if suspect_ids != {"salesman", "insider"}:
        errors.append(f"Suspect IDs must be {{'salesman', 'insider'}}, got {suspect_ids}.")

    serialized = json.dumps(case.model_dump())
    match = IP_DENYLIST_PATTERN.search(serialized)
    if match:
        errors.append(f"Original-IP check failed; forbidden term found: '{match.group(0)}'.")

    return errors
