#!/usr/bin/env python3
"""Generate high-detail stylized clay-matte smooth-shaded humanoid .glb characters for RECALL LIMIT.

Uses trimesh + numpy to sculpt recognizable stylized PBR figures with smooth exported NORMALs:
  - char_detective.glb  (noir fedora + cyan band, trench coat, sculpted calm face, steel-blue eyes)
  - char_salesman.glb   (jacket + knit vest, amber scarf, worried sculpted face, hazel eyes, sleek glasses, light stubble, briefcase)
  - char_insider.glb    (3-piece obsidian suit, crimson tie + bar, composed face, translucent smoked glasses)
  - char_victim.glb     (tailored waistcoat, watch chain, warm chestnut eyes, classic mustache, clear glasses)

All models are grounded flush at y = 0.0 and normalized to height = 1.90 units.
"""

from __future__ import annotations

from pathlib import Path
import numpy as np
import trimesh
from trimesh.visual.material import PBRMaterial

OUT_DIR = Path(__file__).resolve().parents[1] / "frontend" / "public" / "assets" / "models"


def _hex_rgba(hex_color: str, alpha: int = 255) -> list[int]:
    h = hex_color.lstrip("#")
    return [int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), alpha]


def _make_part(
    mesh: trimesh.Trimesh,
    color_hex: str,
    roughness: float = 0.78,
    metallic: float = 0.05,
    emissive_hex: str | None = None,
    alpha: int = 255,
) -> trimesh.Trimesh:
    rgba = [c / 255.0 for c in _hex_rgba(color_hex, alpha)]
    mat_kwargs: dict = {
        "baseColorFactor": rgba,
        "roughnessFactor": roughness,
        "metallicFactor": metallic,
    }
    if alpha < 255:
        mat_kwargs["alphaMode"] = "BLEND"
    if emissive_hex is not None:
        rgb = _hex_rgba(emissive_hex)[:3]
        mat_kwargs["emissiveFactor"] = [c / 255.0 for c in rgb]
    mesh.visual = trimesh.visual.TextureVisuals(material=PBRMaterial(**mat_kwargs))
    return mesh


def _compute_smooth_normals(mesh: trimesh.Trimesh) -> np.ndarray:
    """Pure-numpy area-weighted vertex normals (no scipy dependency or warnings).

    Unmerged meshes (like hard-edged boxes) automatically retain crisp flat face normals,
    while welded organic meshes (head, lips, eyelids, limbs, hair strands) get smooth normals.
    """
    verts = mesh.vertices
    faces = mesh.faces
    v0 = verts[faces[:, 0]]
    v1 = verts[faces[:, 1]]
    v2 = verts[faces[:, 2]]
    face_normals = np.cross(v1 - v0, v2 - v0)
    vn = np.zeros_like(verts, dtype=np.float64)
    np.add.at(vn, faces[:, 0], face_normals)
    np.add.at(vn, faces[:, 1], face_normals)
    np.add.at(vn, faces[:, 2], face_normals)
    lengths = np.linalg.norm(vn, axis=1, keepdims=True)
    safe = np.where(lengths > 1e-12, lengths, 1.0)
    vn = vn / safe
    # Fallback for any degenerate vertex
    bad = lengths[:, 0] <= 1e-12
    if np.any(bad):
        vn[bad] = [0.0, 1.0, 0.0]
    return vn


def _assign_scene_normals(scene: trimesh.Scene) -> None:
    """Populate smooth vertex_normals cache on every geometry before GLB export."""
    for geom in scene.geometry.values():
        if isinstance(geom, trimesh.Trimesh) and len(geom.faces) > 0:
            geom.vertex_normals = _compute_smooth_normals(geom)


def _box(
    size: tuple[float, float, float],
    pos: tuple[float, float, float] = (0.0, 0.0, 0.0),
    rot_xyz: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> trimesh.Trimesh:
    m = trimesh.creation.box(extents=size)
    m.unmerge_vertices()
    if any(rot_xyz):
        m.apply_transform(trimesh.transformations.euler_matrix(*rot_xyz))
    m.apply_translation(pos)
    return m


def _tapered_limb(
    r_bottom: float,
    r_top: float,
    height: float,
    sections: int = 14,
    pos: tuple[float, float, float] = (0.0, 0.0, 0.0),
    rot_xyz: tuple[float, float, float] = (0.0, 0.0, 0.0),
    scale_xz: tuple[float, float] = (1.0, 1.0),
) -> trimesh.Trimesh:
    angles = np.linspace(0, 2 * np.pi, sections, endpoint=False)
    bottom = np.column_stack([
        np.cos(angles) * r_bottom * scale_xz[0],
        np.full(sections, -height / 2.0),
        np.sin(angles) * r_bottom * scale_xz[1],
    ])
    top = np.column_stack([
        np.cos(angles) * r_top * scale_xz[0],
        np.full(sections, height / 2.0),
        np.sin(angles) * r_top * scale_xz[1],
    ])
    verts = np.vstack([bottom, top, [[0.0, -height / 2.0, 0.0]], [[0.0, height / 2.0, 0.0]]])
    ib, it = 2 * sections, 2 * sections + 1
    faces = []
    for i in range(sections):
        j = (i + 1) % sections
        faces.append([i, j, sections + j])
        faces.append([i, sections + j, sections + i])
        faces.append([ib, j, i])
        faces.append([it, sections + i, sections + j])
    m = trimesh.Trimesh(vertices=verts, faces=np.array(faces), process=True)
    trimesh.repair.fix_normals(m)
    if any(rot_xyz):
        m.apply_transform(trimesh.transformations.euler_matrix(*rot_xyz))
    m.apply_translation(pos)
    return m


def _curved_tube(
    points: np.ndarray,
    radii: np.ndarray,
    sections: int = 10,
    squash_y: float = 1.0,
    cap_ends: bool = True,
) -> trimesh.Trimesh:
    """Smooth swept tubular mesh along a 3D polyline with variable radius."""
    n = len(points)
    rings = []
    for i in range(n):
        if i == 0:
            tangent = points[1] - points[0]
        elif i == n - 1:
            tangent = points[-1] - points[-2]
        else:
            tangent = points[i + 1] - points[i - 1]
        t_norm = np.linalg.norm(tangent)
        tangent = tangent / (t_norm if t_norm > 1e-9 else 1.0)
        up = np.array([0.0, 1.0, 0.0])
        if abs(np.dot(tangent, up)) > 0.92:
            up = np.array([0.0, 0.0, 1.0])
        side = np.cross(tangent, up)
        side /= max(np.linalg.norm(side), 1e-9)
        bino = np.cross(side, tangent)
        bino /= max(np.linalg.norm(bino), 1e-9)

        angles = np.linspace(0, 2 * np.pi, sections, endpoint=False)
        r = radii[i]
        ring = (
            points[i]
            + np.outer(np.cos(angles) * r, side)
            + np.outer(np.sin(angles) * r * squash_y, bino)
        )
        rings.append(ring)

    verts = np.vstack(rings)
    faces = []
    for i in range(n - 1):
        a = i * sections
        b = (i + 1) * sections
        for k in range(sections):
            kn = (k + 1) % sections
            faces.append([a + k, a + kn, b + kn])
            faces.append([a + k, b + kn, b + k])

    if cap_ends:
        v_start = len(verts)
        v_end = v_start + 1
        verts = np.vstack([verts, [points[0]], [points[-1]]])
        last = (n - 1) * sections
        for k in range(sections):
            kn = (k + 1) % sections
            faces.append([v_start, kn, k])
            faces.append([v_end, last + k, last + kn])

    m = trimesh.Trimesh(vertices=verts, faces=np.array(faces), process=True)
    trimesh.repair.fix_normals(m)
    return m


def _gauss2(x: np.ndarray, y: np.ndarray, cx: float, cy: float, sx: float, sy: float) -> np.ndarray:
    return np.exp(-0.5 * (((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2))


def _sculpted_head(pos: tuple[float, float, float], role: str) -> trimesh.Trimesh:
    """High-resolution smooth-shaded stylized face with recessed sockets, integrated nose, cheeks & jaw."""
    m = trimesh.creation.icosphere(subdivisions=4, radius=0.146)
    v = m.vertices.copy()

    # Subtle silhouette variation by role
    jaw_w = 0.89 if role == "insider" else 0.86 if role == "salesman" else 0.87
    v[:, 0] *= jaw_w
    v[:, 1] *= 1.18
    v[:, 2] *= 0.96

    x, y, z = v[:, 0], v[:, 1], v[:, 2]
    front = np.clip((z - 0.01) / 0.06, 0.0, 1.0)

    # Taper lower jawline and sculpt a defined chin forward
    lower = np.clip((-0.01 - y) / 0.16, 0.0, 1.0)
    v[:, 0] *= 1.0 - 0.34 * (lower ** 1.15)
    v[:, 2] += 0.016 * front * _gauss2(x, y, 0.0, -0.118, 0.036, 0.028)
    # Subtle chin dimple line
    v[:, 2] -= 0.004 * front * _gauss2(x, y, 0.0, -0.095, 0.028, 0.011)

    # Soft cheek bones & delicate under-cheek hollow
    for s in (-1.0, 1.0):
        v[:, 0] += s * 0.009 * front * _gauss2(x, y, s * 0.072, -0.012, 0.036, 0.032)
        v[:, 2] += 0.009 * front * _gauss2(x, y, s * 0.064, -0.014, 0.032, 0.028)
        v[:, 0] -= s * 0.005 * front * _gauss2(x, y, s * 0.074, -0.066, 0.03, 0.026)

    # Brow ridge & glabella
    brow_bump = _gauss2(x, y, -0.044, 0.060, 0.032, 0.016) + _gauss2(x, y, 0.044, 0.060, 0.032, 0.016)
    v[:, 2] += 0.013 * front * np.clip(brow_bump, 0.0, 1.2)
    v[:, 2] += 0.007 * front * _gauss2(x, y, 0.0, 0.062, 0.022, 0.018)

    # Recessed orbital eye sockets so multi-part eyes sit naturally inside the face
    for s in (-1.0, 1.0):
        v[:, 2] -= 0.016 * front * _gauss2(x, y, s * 0.044, 0.024, 0.026, 0.020)

    # Integrated smooth sculpted nose bridge, rounded tip & nostril wings
    nose_bridge = _gauss2(x, y, 0.0, 0.016, 0.013, 0.032)
    nose_tip = _gauss2(x, y, 0.0, -0.024, 0.015, 0.015)
    wing_l = _gauss2(x, y, -0.016, -0.030, 0.009, 0.008)
    wing_r = _gauss2(x, y, 0.016, -0.030, 0.009, 0.008)
    v[:, 2] += front * (0.018 * nose_bridge + 0.028 * nose_tip + 0.012 * (wing_l + wing_r))
    # Subtle drop on underside of nose tip
    v[:, 1] -= 0.005 * front * _gauss2(x, y, 0.0, -0.036, 0.018, 0.009)

    # Subtle philtrum indent above upper lip
    v[:, 2] -= 0.003 * front * _gauss2(x, y, 0.0, -0.048, 0.009, 0.010)
    # Soft mouth-region fullness cushion
    v[:, 2] += 0.006 * front * _gauss2(x, y, 0.0, -0.072, 0.036, 0.020)

    # Subtle flat temples
    side = np.abs(v[:, 0]) > 0.105
    v[side, 0] *= 0.96

    m.vertices = v
    trimesh.repair.fix_normals(m)
    m.apply_translation(pos)
    return m


def _add_clear_eyes(add, head_pos: tuple[float, float, float], role: str, skin_hex: str, hair_hex: str) -> None:
    hx, hy, hz = head_pos
    iris_map = {
        "detective": "#3b7899",
        "salesman": "#7c5230",
        "insider": "#5a6d7e",
        "victim": "#594334",
    }
    iris_hex = iris_map.get(role, "#4b6b82")
    lash_hex = "#141114"

    for side, s in (("L", -1.0), ("R", 1.0)):
        # Center of eye seated inside orbital socket, rotated slightly outward to hug skull curve
        cx = hx + s * 0.0435
        cy = hy + 0.024
        cz = hz + 0.116
        yaw = s * 0.21
        rot_eye = trimesh.transformations.euler_matrix(0.0, yaw, 0.0)

        def place(mesh: trimesh.Trimesh, lx: float, ly: float, lz: float) -> trimesh.Trimesh:
            mesh.apply_translation((lx, ly, lz))
            mesh.apply_transform(rot_eye)
            mesh.apply_translation((cx, cy, cz))
            return mesh

        # Sclera (off-white eyeball with gentle emissive so whites read cleanly in moody lighting)
        sclera = trimesh.creation.icosphere(subdivisions=3, radius=0.023)
        sclera.apply_scale((1.10, 0.86, 0.72))
        add(f"eye_sclera_{side}", place(sclera, 0.0, 0.0, 0.0), "#f5f3ef", roughness=0.22, emissive="#1c1c22")

        # Colored iris dome
        iris = trimesh.creation.icosphere(subdivisions=2, radius=0.0128)
        iris.apply_scale((0.96, 1.0, 0.36))
        add(f"eye_iris_{side}", place(iris, 0.0, -0.0005, 0.0145), iris_hex, roughness=0.20, emissive=iris_hex if role == "detective" else "#161210")

        # Glossy black pupil
        pupil = trimesh.creation.icosphere(subdivisions=2, radius=0.0068)
        pupil.apply_scale((1.0, 1.0, 0.34))
        add(f"eye_pupil_{side}", place(pupil, 0.0, -0.0005, 0.0185), "#07090e", roughness=0.10)

        # Crisp corneal specular catchlight
        spec = trimesh.creation.icosphere(subdivisions=1, radius=0.0034)
        add(f"eye_spec_{side}", place(spec, -0.0042, 0.0046, 0.0205), "#ffffff", roughness=0.06, emissive="#f0f9ff")

        # Curved upper & lower eyelids framing the eye socket cleanly
        t = np.linspace(-1.0, 1.0, 9)
        top_pts = np.column_stack([
            t * 0.027,
            0.0145 * (1.0 - 0.72 * t * t) + (0.0018 if role == "insider" else 0.0032),
            0.0155 * (1.0 - 0.42 * t * t),
        ])
        top_r = 0.0052 * (1.0 - 0.25 * t * t)
        lid_top = _curved_tube(top_pts, top_r, sections=8, squash_y=0.78)
        add(f"eye_lid_top_{side}", place(lid_top, 0.0, 0.0, 0.001), skin_hex, roughness=0.72)

        bot_pts = np.column_stack([
            t * 0.024,
            -0.0125 * (1.0 - 0.75 * t * t) - 0.0022,
            0.0145 * (1.0 - 0.42 * t * t),
        ])
        bot_r = 0.0038 * (1.0 - 0.30 * t * t)
        lid_bot = _curved_tube(bot_pts, bot_r, sections=8, squash_y=0.72)
        add(f"eye_lid_bot_{side}", place(lid_bot, 0.0, 0.0, 0.001), skin_hex, roughness=0.74)

        # Dark upper eyelash curve for razor-sharp eye readability from any distance
        lash_pts = np.column_stack([
            t * 0.0265,
            0.0115 * (1.0 - 0.78 * t * t) + (0.001 if role == "insider" else 0.0025),
            0.0185 * (1.0 - 0.40 * t * t),
        ])
        lash_r = 0.0024 * (1.0 - 0.20 * t * t)
        lash = _curved_tube(lash_pts, lash_r, sections=6, squash_y=0.85)
        add(f"eye_lash_{side}", place(lash, 0.0, 0.0, 0.0), lash_hex if role != "victim" else hair_hex, roughness=0.65)


def _add_curved_brows(add, head_pos: tuple[float, float, float], role: str, hair_hex: str) -> None:
    hx, hy, hz = head_pos
    for side, s in (("L", -1.0), ("R", 1.0)):
        u = np.linspace(0.0, 1.0, 8)  # 0 = inner, 1 = outer
        bx = s * (0.018 + u * 0.052)
        if role == "salesman":
            # Worried upturned inner brow
            by = 0.062 - 0.012 * (u ** 1.2) + 0.004 * np.sin(u * np.pi)
        elif role == "insider":
            # Sharp low confident brow
            by = 0.053 + 0.008 * u + 0.004 * np.sin(u * np.pi)
        elif role == "victim":
            # Gentle arched brow
            by = 0.057 + 0.007 * np.sin(u * np.pi)
        else:
            # Focused calm detective brow
            by = 0.055 + 0.003 * u + 0.004 * np.sin(u * np.pi)
        bz = 0.141 - 0.022 * (u ** 1.65)
        pts = np.column_stack([hx + bx, hy + by, hz + bz])
        radii = 0.0062 * (1.0 - 0.42 * u) + 0.0018 * np.sin(u * np.pi)
        add(f"brow_{side}", _curved_tube(pts, radii, sections=8, squash_y=0.72), hair_hex, roughness=0.80)


def _add_clear_mouth(add, head_pos: tuple[float, float, float], role: str, skin_hex: str) -> None:
    hx, hy, hz = head_pos
    # Subtle nostril shadow ovals beneath the sculpted nose tip
    for side, s in (("L", -1.0), ("R", 1.0)):
        nost = trimesh.creation.icosphere(subdivisions=1, radius=0.005)
        nost.apply_scale((1.15, 0.62, 0.72))
        nost.apply_translation((hx + s * 0.0115, hy - 0.036, hz + 0.145))
        add(f"nose_nostril_{side}", nost, "#7c5244", roughness=0.88)

    # Lip tint subtly warmer than skin for crisp close-up definition
    lip_map = {
        "detective": "#b87f73",
        "salesman": "#b0786c",
        "insider": "#ad726a",
        "victim": "#a6766e",
    }
    lip_hex = lip_map.get(role, "#b47b70")

    t = np.linspace(-1.0, 1.0, 11)
    width = 0.031 if role == "insider" else 0.0285
    if role == "salesman":
        curve = -0.0065 * (t * t)  # anxious slight downturn
    elif role == "insider":
        curve = 0.0045 * (t * t) + 0.0028 * t  # subtle composed asymmetric smirk
    else:
        curve = 0.0018 * (t * t)  # calm neutral expression

    base_y = hy - 0.072
    base_z = hz + 0.130

    # Upper lip with gentle Cupid's bow
    bow = 0.0022 * np.exp(-((np.abs(t) - 0.24) / 0.18) ** 2) - 0.0012 * np.exp(-(t / 0.14) ** 2)
    upper_pts = np.column_stack([
        hx + t * width,
        base_y + 0.0038 + curve + bow,
        base_z - 0.0115 * (t * t),
    ])
    upper_r = 0.0048 * (1.0 - 0.45 * (t * t))
    add("lip_upper", _curved_tube(upper_pts, upper_r, sections=8, squash_y=0.72), lip_hex, roughness=0.62)

    # Slightly fuller lower lip
    lower_pts = np.column_stack([
        hx + t * (width * 0.92),
        base_y - 0.0052 + curve * 0.85,
        base_z + 0.0018 - 0.0105 * (t * t),
    ])
    lower_r = 0.0056 * (1.0 - 0.42 * (t * t))
    add("lip_lower", _curved_tube(lower_pts, lower_r, sections=8, squash_y=0.78), lip_hex, roughness=0.58)

    # Dark crisp mouth-parting crease line
    crease_pts = np.column_stack([
        hx + t * (width * 1.03),
        base_y - 0.0005 + curve,
        base_z + 0.0026 - 0.0112 * (t * t),
    ])
    crease_r = 0.0017 * (1.0 - 0.30 * (t * t))
    add("mouth_line", _curved_tube(crease_pts, crease_r, sections=6, squash_y=0.7), "#4f2c2b", roughness=0.78)

    # Tiny subtle chin highlight contour under lower lip
    chin_pad = trimesh.creation.icosphere(subdivisions=1, radius=0.018)
    chin_pad.apply_scale((1.15, 0.55, 0.45))
    chin_pad.apply_translation((hx, base_y - 0.025, base_z - 0.006))
    add("mouth_chin_soft", chin_pad, skin_hex, roughness=0.72)


def _add_sculpted_ears(add, head_pos: tuple[float, float, float], skin_hex: str) -> None:
    hx, hy, hz = head_pos
    for side, s in (("L", -1.0), ("R", 1.0)):
        ear = trimesh.creation.icosphere(subdivisions=2, radius=0.030)
        ear.apply_scale((0.46, 1.15, 0.78))
        ear.apply_transform(trimesh.transformations.euler_matrix(0.0, s * -0.18, s * 0.08))
        ear.apply_translation((hx + s * 0.123, hy + 0.004, hz - 0.008))
        add(f"ear_outer_{side}", ear, skin_hex, roughness=0.74)

        inner = trimesh.creation.icosphere(subdivisions=1, radius=0.017)
        inner.apply_scale((0.40, 0.95, 0.60))
        inner.apply_translation((hx + s * 0.128, hy + 0.004, hz - 0.003))
        add(f"ear_inner_{side}", inner, "#b88e7c", roughness=0.82)


def _add_facial_hair(add, head_pos: tuple[float, float, float], role: str, hair_hex: str) -> None:
    hx, hy, hz = head_pos
    if role == "salesman":
        # Light sculpted jaw/chin beard trim for nervous salesman character readability
        t = np.linspace(-1.0, 1.0, 9)
        pts = np.column_stack([
            hx + t * 0.056,
            hy - 0.122 + 0.032 * (t * t),
            hz + 0.098 - 0.045 * (t * t),
        ])
        radii = 0.0105 * (1.0 - 0.35 * (t * t))
        add("beard_chin", _curved_tube(pts, radii, sections=8, squash_y=0.75), hair_hex, roughness=0.88)
    elif role == "victim":
        # Distinguished watchmaker curved mustache
        for side, s in (("L", -1.0), ("R", 1.0)):
            u = np.linspace(0.0, 1.0, 7)
            pts = np.column_stack([
                hx + s * (0.003 + u * 0.039),
                hy - 0.054 - 0.011 * (u ** 1.4),
                hz + 0.139 - 0.018 * (u ** 1.6),
            ])
            radii = 0.0092 * (1.0 - 0.42 * u)
            add(f"mustache_{side}", _curved_tube(pts, radii, sections=8, squash_y=0.78), hair_hex, roughness=0.84)


def _add_eyeglasses(add, head_pos: tuple[float, float, float], frame_hex: str, lens_alpha: int = 28) -> None:
    hx, hy, hz = head_pos
    ey = hy + 0.023
    ez = hz + 0.149
    for side, s in (("L", -1.0), ("R", 1.0)):
        ex = hx + s * 0.046
        yaw = s * 0.18
        rim = trimesh.creation.torus(major_radius=0.031, minor_radius=0.0034, major_sections=20, minor_sections=10)
        rim.apply_transform(trimesh.transformations.euler_matrix(0.0, yaw, 0.0))
        rim.apply_translation((ex, ey, ez))
        add(f"glass_rim_{side}", rim, frame_hex, roughness=0.30, metallic=0.78)

        # Translucent tinted lens so eyes stay clearly visible in POV close-ups
        lens = trimesh.creation.cylinder(radius=0.029, height=0.0022, sections=16)
        lens.apply_transform(trimesh.transformations.euler_matrix(np.pi / 2, 0.0, 0.0))
        lens.apply_transform(trimesh.transformations.euler_matrix(0.0, yaw, 0.0))
        lens.apply_translation((ex, ey, ez - 0.001))
        lens_color = "#101622" if lens_alpha > 60 else "#d8eef8"
        add(f"glass_lens_{side}", lens, lens_color, roughness=0.10, metallic=0.25, alpha=lens_alpha)

        # Curved sleek temple arm back toward the ear
        arm_pts = np.array([
            [hx + s * 0.075, ey + 0.004, ez - 0.004],
            [hx + s * 0.108, ey + 0.006, hz + 0.068],
            [hx + s * 0.123, ey + 0.003, hz + 0.002],
        ])
        add(f"glass_arm_{side}", _curved_tube(arm_pts, np.array([0.003, 0.0032, 0.0028]), sections=6), frame_hex, roughness=0.32, metallic=0.76)

    # Delicate arched nose bridge
    bridge_pts = np.array([
        [hx - 0.016, ey + 0.004, ez + 0.001],
        [hx, ey + 0.010, ez + 0.007],
        [hx + 0.016, ey + 0.004, ez + 0.001],
    ])
    add("glass_bridge", _curved_tube(bridge_pts, np.array([0.003, 0.003, 0.003]), sections=6), frame_hex, roughness=0.30, metallic=0.78)


def _add_layered_hair(add, head_pos: tuple[float, float, float], hair_hex: str, style: str) -> None:
    hx, hy, hz = head_pos
    crown = trimesh.creation.icosphere(subdivisions=3, radius=0.149)
    cv = crown.vertices.copy()
    cv[:, 1] *= 0.88
    cv[:, 0] *= 0.93
    cv[:, 2] *= 0.98
    # Lift front hairline so forehead, eyebrows & eyes stay unobstructed
    front_cut = (cv[:, 2] > 0.025) & (cv[:, 1] < 0.036)
    cv[front_cut, 1] = 0.036 + (cv[front_cut, 2] - 0.025) * 0.18
    crown.vertices = cv
    trimesh.repair.fix_normals(crown)
    crown.apply_translation((hx, hy + 0.070, hz - 0.022))
    add("hair_crown", crown, hair_hex, roughness=0.80)

    # Contoured smooth sideburns
    for side, s in (("L", -1.0), ("R", 1.0)):
        sb_pts = np.array([
            [hx + s * 0.114, hy + 0.075, hz + 0.006],
            [hx + s * 0.120, hy + 0.022, hz + 0.010],
            [hx + s * 0.115, hy - 0.026, hz + 0.006],
        ])
        add(f"sideburn_{side}", _curved_tube(sb_pts, np.array([0.020, 0.018, 0.011]), sections=8, squash_y=0.8), hair_hex, roughness=0.82)

    # Smooth sculpted nape volume
    nape = trimesh.creation.icosphere(subdivisions=2, radius=0.105)
    nape.apply_scale((0.92, 0.85, 0.62))
    nape.apply_translation((hx, hy + 0.002, hz - 0.102))
    add("hair_nape", nape, hair_hex, roughness=0.82)

    # Smooth curved hair strands (replaces old rectangular boxes!)
    if style == "tousled":
        strands = [
            ([[-0.08, 0.13, -0.02], [-0.095, 0.17, 0.06], [-0.07, 0.135, 0.13]], [0.034, 0.030, 0.014]),
            ([[-0.02, 0.15, -0.04], [-0.025, 0.19, 0.05], [0.01, 0.15, 0.135]], [0.038, 0.034, 0.015]),
            ([[0.045, 0.145, -0.03], [0.065, 0.18, 0.05], [0.085, 0.132, 0.118]], [0.036, 0.030, 0.013]),
            ([[0.092, 0.11, -0.05], [0.118, 0.135, 0.02], [0.115, 0.088, 0.07]], [0.028, 0.024, 0.012]),
            ([[-0.095, 0.11, -0.05], [-0.118, 0.13, 0.01], [-0.112, 0.085, 0.065]], [0.028, 0.024, 0.012]),
            ([[0.0, 0.145, -0.03], [0.0, 0.155, -0.10], [0.0, 0.085, -0.138]], [0.048, 0.040, 0.022]),
        ]
    elif style == "slicked":
        strands = [
            ([[-0.065, 0.125, 0.095], [-0.065, 0.165, 0.00], [-0.055, 0.12, -0.105]], [0.022, 0.032, 0.024]),
            ([[0.0, 0.13, 0.10], [0.0, 0.175, 0.00], [0.0, 0.125, -0.11]], [0.025, 0.036, 0.026]),
            ([[0.065, 0.125, 0.095], [0.065, 0.165, 0.00], [0.055, 0.12, -0.105]], [0.022, 0.032, 0.024]),
            ([[-0.098, 0.095, 0.055], [-0.11, 0.125, -0.02], [-0.092, 0.095, -0.098]], [0.018, 0.024, 0.018]),
            ([[0.098, 0.095, 0.055], [0.11, 0.125, -0.02], [0.092, 0.095, -0.098]], [0.018, 0.024, 0.018]),
        ]
    else:
        strands = [
            ([[-0.06, 0.13, 0.02], [-0.075, 0.165, 0.075], [-0.04, 0.135, 0.125]], [0.030, 0.028, 0.014]),
            ([[0.015, 0.145, 0.00], [0.03, 0.175, 0.065], [0.065, 0.135, 0.112]], [0.032, 0.028, 0.014]),
            ([[0.085, 0.115, -0.02], [0.108, 0.135, 0.025], [0.105, 0.095, 0.068]], [0.024, 0.022, 0.012]),
            ([[0.0, 0.14, -0.04], [0.0, 0.15, -0.105], [0.0, 0.085, -0.138]], [0.044, 0.038, 0.020]),
        ]

    for idx, (pts_local, r_list) in enumerate(strands):
        pts = np.array(pts_local, dtype=np.float64) + np.array([hx, hy, hz])
        add(f"hair_strand_{idx}", _curved_tube(pts, np.array(r_list, dtype=np.float64), sections=10, squash_y=0.75), hair_hex, roughness=0.74)


def _build_detailed_humanoid(
    role: str,
    coat_hex: str,
    trouser_hex: str,
    shirt_hex: str,
    boot_hex: str,
    skin_hex: str,
    hair_hex: str,
    shoulder_width: float = 0.26,
    coat_skirt_h: float = 0.36,
    hunch: float = 0.0,
) -> trimesh.Scene:
    scene = trimesh.Scene()

    def add(
        name: str,
        mesh: trimesh.Trimesh,
        color: str,
        roughness: float = 0.80,
        metallic: float = 0.06,
        emissive: str | None = None,
        alpha: int = 255,
    ):
        scene.add_geometry(
            _make_part(mesh, color, roughness=roughness, metallic=metallic, emissive_hex=emissive, alpha=alpha),
            node_name=name,
        )

    # --- Detailed Oxford Boots & Trousers (grounded flush at y = 0.0) ---
    for side, s in (("L", -1.0), ("R", 1.0)):
        lx = s * 0.098
        add(f"sole_{side}", _box((0.106, 0.022, 0.225), (lx, 0.011, 0.036)), "#0e1118", roughness=0.62, metallic=0.14)
        add(f"heel_{side}", _box((0.096, 0.032, 0.078), (lx, 0.032, -0.04)), boot_hex, roughness=0.52, metallic=0.12)
        add(f"boot_body_{side}", _box((0.10, 0.068, 0.19), (lx, 0.056, 0.035)), boot_hex, roughness=0.46, metallic=0.14)
        add(f"toe_cap_{side}", _tapered_limb(0.05, 0.042, 0.06, 12, (lx, 0.046, 0.12), (np.pi / 2, 0.0, 0.0), scale_xz=(1.0, 0.72)), boot_hex, roughness=0.38, metallic=0.18)
        add(f"ankle_{side}", _tapered_limb(0.052, 0.062, 0.12, 12, (lx, 0.14, 0.0)), trouser_hex, roughness=0.86)
        add(f"calf_{side}", _tapered_limb(0.059, 0.079, 0.34, 14, (lx, 0.36, 0.0)), trouser_hex, roughness=0.86)
        add(f"knee_{side}", trimesh.creation.icosphere(subdivisions=2, radius=0.068).apply_translation((lx, 0.52, 0.025)), trouser_hex, roughness=0.84)
        add(f"thigh_{side}", _tapered_limb(0.079, 0.095, 0.34, 14, (lx * 1.02, 0.68, 0.0)), trouser_hex, roughness=0.86)

    # --- Pelvis & Split-Front Tailored Coat Skirt ---
    add("pelvis", _tapered_limb(0.16, 0.178, 0.16, 14, (0.0, 0.84, 0.0), scale_xz=(1.14, 0.78)), trouser_hex, roughness=0.86)
    skirt_y = 0.85 - (coat_skirt_h - 0.28) * 0.38
    for side, s in (("L", -1.0), ("R", 1.0)):
        add(
            f"coat_skirt_f_{side}",
            _box((0.17, coat_skirt_h, 0.16), (s * 0.105, skirt_y, 0.03), (0.0, s * -0.1, s * 0.09)),
            coat_hex,
            roughness=0.80,
        )
    add("coat_skirt_back", _box((0.39, coat_skirt_h * 1.04, 0.15), (0.0, skirt_y, -0.05), (0.06, 0.0, 0.0)), coat_hex, roughness=0.80)

    # --- Torso, Shirt V-Placket & Broad Layered Shoulders ---
    chest_z = hunch * 0.09
    add("waist", _tapered_limb(0.17, 0.194, 0.24, 14, (0.0, 1.04, chest_z * 0.5), (hunch, 0.0, 0.0), scale_xz=(1.14, 0.72)), coat_hex)
    add("chest", _tapered_limb(0.194, shoulder_width * 0.94, 0.31, 14, (0.0, 1.28, chest_z), (hunch, 0.0, 0.0), scale_xz=(1.18, 0.70)), coat_hex)
    add("inner_shirt", _box((0.125, 0.26, 0.046), (0.0, 1.29, chest_z + 0.118), (hunch, 0.0, 0.0)), shirt_hex, roughness=0.72)

    for side, s in (("L", -1.0), ("R", 1.0)):
        add(f"shoulder_{side}", _box((0.13, 0.115, 0.20), (s * (shoulder_width - 0.025), 1.38, chest_z), (hunch, 0.0, -s * 0.15)), coat_hex)
        arm_x = s * (shoulder_width + 0.015)
        right_fwd = -0.34 if (role == "detective" and s > 0) else 0.0
        add(
            f"upper_arm_{side}",
            _tapered_limb(0.057, 0.069, 0.28, 12, (arm_x, 1.21, chest_z + 0.015), (0.08 + hunch + right_fwd * 0.4, 0.0, s * 0.14)),
            coat_hex,
        )
        elbow = trimesh.creation.icosphere(subdivisions=2, radius=0.056)
        elbow.apply_translation((arm_x + s * 0.02, 1.08, chest_z + 0.025 - right_fwd * 0.08))
        add(f"elbow_{side}", elbow, coat_hex)
        fa_z = chest_z + 0.07 - right_fwd * 0.22
        fa_y = 0.96 - right_fwd * 0.12
        add(
            f"forearm_{side}",
            _tapered_limb(0.045, 0.055, 0.26, 12, (arm_x + s * 0.028, fa_y, fa_z), (-0.30 + right_fwd, 0.0, s * 0.04)),
            coat_hex,
        )
        add(
            f"cuff_{side}",
            _tapered_limb(0.047, 0.049, 0.036, 12, (arm_x + s * 0.031, fa_y - 0.11, fa_z + 0.035), (-0.30 + right_fwd, 0.0, s * 0.04)),
            shirt_hex,
            roughness=0.68,
        )
        hx_pos = arm_x + s * 0.032
        hy_pos = fa_y - 0.155
        hz_pos = fa_z + 0.055
        hand = trimesh.creation.icosphere(subdivisions=2, radius=0.044)
        hand.apply_translation((hx_pos, hy_pos, hz_pos))
        add(f"hand_{side}", hand, skin_hex, roughness=0.74)
        add(f"thumb_{side}", _box((0.022, 0.042, 0.024), (hx_pos - s * 0.032, hy_pos + 0.01, hz_pos + 0.025), (0.2, 0.0, s * 0.35)), skin_hex, roughness=0.74)

    # --- High-Detail Smooth Sculpted Neck, Face, Eyes, Lips, Brows, Ears & Hair ---
    neck_z = chest_z + 0.015
    add("neck", _tapered_limb(0.064, 0.056, 0.12, 16, (0.0, 1.44, neck_z)), skin_hex, roughness=0.72)
    head_pos = (0.0, 1.585, neck_z + 0.012)
    hx, hy, hz = head_pos
    add("head", _sculpted_head(head_pos, role), skin_hex, roughness=0.68)
    _add_sculpted_ears(add, head_pos, skin_hex)
    _add_clear_eyes(add, head_pos, role, skin_hex, hair_hex)
    _add_curved_brows(add, head_pos, role, hair_hex)
    _add_clear_mouth(add, head_pos, role, skin_hex)
    _add_facial_hair(add, head_pos, role, hair_hex)

    hair_style = "tousled" if role == "salesman" else "slicked" if role == "insider" else "classic"
    _add_layered_hair(add, head_pos, hair_hex, style=hair_style)

    # --- Role-Specific Signature Gear & Silhouette Props ---
    if role == "detective":
        brim = trimesh.creation.cylinder(radius=0.25, height=0.022, sections=24)
        bv = brim.vertices.copy()
        bv[:, 1] += 0.024 * np.cos(np.arctan2(bv[:, 2], bv[:, 0]) * 2.0)
        brim.vertices = bv
        trimesh.repair.fix_normals(brim)
        brim.apply_transform(trimesh.transformations.euler_matrix(-0.08, 0.0, 0.04))
        brim.apply_translation((hx, hy + 0.122, hz + 0.005))
        add("fedora_brim", brim, "#1b2232", roughness=0.72)
        hat_crown = _tapered_limb(0.145, 0.118, 0.145, 20, (hx, hy + 0.192, hz + 0.005), (-0.08, 0.0, 0.04), scale_xz=(0.94, 1.06))
        add("fedora_crown", hat_crown, "#232c40", roughness=0.74)
        band = _tapered_limb(0.148, 0.142, 0.028, 20, (hx, hy + 0.139, hz + 0.005), (-0.08, 0.0, 0.04), scale_xz=(0.95, 1.07))
        add("fedora_cyan_band", band, "#22d3ee", roughness=0.32, emissive="#22d3ee")

        add("collar_back", _box((0.28, 0.14, 0.04), (0.0, 1.46, neck_z - 0.10), (-0.18, 0.0, 0.0)), coat_hex)
        for s in (-1.0, 1.0):
            add(f"collar_{int(s)}", _box((0.04, 0.14, 0.18), (s * 0.125, 1.46, neck_z - 0.005), (0.0, -s * 0.34, s * 0.16)), coat_hex)
            add(f"cyan_trim_{int(s)}", _box((0.018, 0.14, 0.022), (s * 0.11, 1.465, neck_z + 0.075), (0.0, -s * 0.34, s * 0.16)), "#22d3ee", roughness=0.3, emissive="#22d3ee")
            add(f"epaulette_{int(s)}", _box((0.12, 0.024, 0.055), (s * 0.215, 1.445, chest_z), (0.0, 0.0, -s * 0.16)), "#1c2438", roughness=0.72)
            for row, by in enumerate((1.24, 1.13, 1.02)):
                add(f"btn_{int(s)}_{row}", trimesh.creation.cylinder(radius=0.013, height=0.014, sections=10).apply_transform(trimesh.transformations.euler_matrix(np.pi / 2, 0.0, 0.0)).apply_translation((s * 0.068, by, chest_z + 0.146)), "#d4a448", roughness=0.28, metallic=0.82)

        add("belt", _tapered_limb(0.188, 0.192, 0.05, 14, (0.0, 0.96, chest_z * 0.4), scale_xz=(1.16, 0.74)), "#111622", roughness=0.52)
        add("belt_buckle", _box((0.07, 0.06, 0.026), (0.0, 0.96, 0.15)), "#cbd5e1", roughness=0.25, metallic=0.85)
        add("tablet_body", _box((0.16, 0.02, 0.22), (0.31, 0.87, 0.24), (0.55, -0.3, 0.12)), "#0f172a", roughness=0.35, metallic=0.5)
        add("tablet_screen", _box((0.13, 0.01, 0.18), (0.31, 0.882, 0.246), (0.55, -0.3, 0.12)), "#22d3ee", roughness=0.2, emissive="#22d3ee")

    elif role == "salesman":
        _add_eyeglasses(add, head_pos, "#b89056", lens_alpha=28)
        add("knit_vest", _box((0.175, 0.25, 0.05), (0.0, 1.15, chest_z + 0.115), (hunch, 0.0, 0.0)), "#7c4a2d", roughness=0.88)
        scarf1 = trimesh.creation.torus(major_radius=0.128, minor_radius=0.05, major_sections=20, minor_sections=10)
        scarf1.apply_transform(trimesh.transformations.euler_matrix(np.pi / 2 + 0.1, 0.0, 0.0))
        scarf1.apply_translation((0.0, 1.41, neck_z + 0.015))
        add("amber_scarf_top", scarf1, "#fb923c", roughness=0.85)
        scarf2 = trimesh.creation.torus(major_radius=0.138, minor_radius=0.036, major_sections=20, minor_sections=10)
        scarf2.apply_transform(trimesh.transformations.euler_matrix(np.pi / 2 + 0.04, 0.0, 0.0))
        scarf2.apply_translation((0.0, 1.375, neck_z + 0.02))
        add("amber_scarf_bot", scarf2, "#ea580c", roughness=0.88)
        add("scarf_tail", _box((0.088, 0.26, 0.042), (0.055, 1.24, chest_z + 0.148), (0.0, 0.0, -0.16)), "#f59e0b", roughness=0.85)
        add("satchel_strap", _box((0.046, 0.66, 0.032), (-0.01, 1.12, chest_z + 0.148), (0.0, 0.0, -0.62)), "#7c4a2d", roughness=0.7)
        add("satchel_buckle", _box((0.062, 0.05, 0.04), (0.06, 1.19, chest_z + 0.156), (0.0, 0.0, -0.62)), "#d4a448", roughness=0.3, metallic=0.82)
        add("case_body", _box((0.14, 0.29, 0.36), (-0.28, 0.80, 0.04), (0.04, 0.12, 0.08)), "#6e4228", roughness=0.74)
        add("case_flap", _box((0.155, 0.14, 0.37), (-0.286, 0.885, 0.04), (0.04, 0.12, 0.08)), "#5a351f", roughness=0.72)
        add("case_handle", _box((0.03, 0.055, 0.11), (-0.28, 0.96, 0.04), (0.04, 0.12, 0.08)), "#3c2315", roughness=0.68)
        for cz in (-0.07, 0.13):
            add(f"case_clasp_{cz:.2f}", _box((0.025, 0.045, 0.032), (-0.36, 0.82, cz), (0.04, 0.12, 0.08)), "#d4a448", roughness=0.28, metallic=0.84)

    elif role == "insider":
        # Translucent smoked lenses (alpha=95) so eyes remain readable through the shades
        _add_eyeglasses(add, head_pos, "#cbd5e1", lens_alpha=95)
        add("tie_knot", _box((0.046, 0.042, 0.036), (0.0, 1.36, chest_z + 0.144)), "#b91c1c", roughness=0.45)
        add("crimson_tie", _tapered_limb(0.036, 0.022, 0.27, 10, (0.0, 1.20, chest_z + 0.145), scale_xz=(1.0, 0.45)), "#ef4444", roughness=0.42, emissive="#660b0b")
        add("tie_bar", _box((0.062, 0.011, 0.012), (0.0, 1.21, chest_z + 0.158)), "#e5b84b", roughness=0.22, metallic=0.9)
        add("pocket_square", _box((0.072, 0.048, 0.025), (0.12, 1.23, chest_z + 0.14), (0.0, -0.15, 0.22)), "#ef4444", roughness=0.48, emissive="#550909")
        for s in (-1.0, 1.0):
            add(f"lapel_{int(s)}", _box((0.062, 0.29, 0.038), (s * 0.082, 1.29, chest_z + 0.132), (0.0, -s * 0.22, s * 0.24)), "#0e111a", roughness=0.68)
        add("wrist_watch", trimesh.creation.cylinder(radius=0.05, height=0.026, sections=14).apply_translation((-0.29, 0.85, chest_z + 0.105)), "#cbd5e1", roughness=0.25, metallic=0.88)

    else:
        _add_eyeglasses(add, head_pos, "#94a3b8", lens_alpha=28)
        add("shirt_collar", _tapered_limb(0.115, 0.125, 0.065, 12, (0.0, 1.40, neck_z + 0.01), scale_xz=(1.05, 0.85)), shirt_hex, roughness=0.76)
        add("waistcoat", _box((0.175, 0.28, 0.05), (0.0, 1.15, chest_z + 0.116)), "#2f384a", roughness=0.82)
        for idx, by in enumerate((1.24, 1.17, 1.10, 1.03)):
            add(f"v_btn_{idx}", trimesh.creation.cylinder(radius=0.01, height=0.012, sections=10).apply_transform(trimesh.transformations.euler_matrix(np.pi / 2, 0.0, 0.0)).apply_translation((0.0, by, chest_z + 0.145)), "#d4a448", roughness=0.28, metallic=0.82)
        chain = trimesh.creation.torus(major_radius=0.058, minor_radius=0.006, major_sections=16, minor_sections=8)
        chain.apply_translation((0.058, 1.06, chest_z + 0.144))
        add("watch_chain", chain, "#d4a448", roughness=0.26, metallic=0.88)

    # Normalize exact floor grounding (min.y = 0.0) and crisp isometric height (1.90)
    bounds = scene.bounds
    cur_h = bounds[1][1] - bounds[0][1]
    scale = 1.90 / cur_h
    cx = (bounds[0][0] + bounds[1][0]) / 2.0
    cz = (bounds[0][2] + bounds[1][2]) / 2.0
    T = np.eye(4)
    T[0, 3] = -cx
    T[1, 3] = -bounds[0][1]
    T[2, 3] = -cz
    scene.apply_transform(T)
    scene.apply_transform(np.diag([scale, scale, scale, 1.0]))

    # Populate smooth vertex normals after final transform (zero scipy warnings)
    _assign_scene_normals(scene)
    return scene


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    specs = [
        ("char_detective", "#2b364d", "#182030", "#cbd5e1", "#0f141f", "#e8c8b3", "#181d2b", 0.265, 0.50, 0.0),
        ("char_salesman", "#3d4457", "#23293a", "#e8e2d8", "#181c26", "#e4c5af", "#3b2c23", 0.245, 0.30, 0.06),
        ("char_insider", "#141824", "#10141e", "#f1f5f9", "#0b0d14", "#e6c7b4", "#12151f", 0.27, 0.36, -0.01),
        ("char_victim", "#475269", "#2b3344", "#dce4f0", "#181e2a", "#ddc7be", "#3d4354", 0.25, 0.30, 0.01),
    ]
    for name, coat, trouser, shirt, boot, skin, hair, sw, skh, hunch in specs:
        scene = _build_detailed_humanoid(name.replace("char_", ""), coat, trouser, shirt, boot, skin, hair, sw, skh, hunch)
        out_path = OUT_DIR / f"{name}.glb"
        scene.export(str(out_path), file_type="glb", include_normals=True)
        data = out_path.read_bytes()
        assert data[:4] == b"glTF", f"Invalid GLB magic for {out_path}"
        total_faces = sum(len(g.faces) for g in scene.geometry.values())
        print(f"{out_path.name}: {len(data) / 1024:.1f} KB | {total_faces} tris | bounds y=[{scene.bounds[0][1]:.3f}, {scene.bounds[1][1]:.3f}]")


if __name__ == "__main__":
    main()
