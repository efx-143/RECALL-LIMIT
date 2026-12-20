import type { ActorKeyframe, ActorTrack } from "../types/case";

export type IslandTheme = "watch_shop" | "station_alley" | "glass_study";

export interface ObstacleBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const GRID_STEP = 0.4;
const CLEARANCE = 0.34;
const MIN_X = -4.4;
const MAX_X = 4.4;
const MIN_Z = -3.2;
const MAX_Z = 3.3;

const RAW_OBSTACLES: Record<IslandTheme, ObstacleBox[]> = {
  watch_shop: [
    // Back glass wall (z = -2.9)
    { minX: -3.35, maxX: 3.35, minZ: -3.05, maxZ: -2.75 },
    // Upper-left glass wall (leaves doorway z in [0.45, 1.85] wide open!)
    { minX: -3.45, maxX: -3.15, minZ: -2.9, maxZ: 0.4 },
    // Right glass wall (x = 3.3, z in [-2.9, 0.7])
    { minX: 3.15, maxX: 3.45, minZ: -2.9, maxZ: 0.7 },
    // Watch display counter (x=0.6, z=0.55, w=2.55, d=0.94)
    { minX: -0.7, maxX: 1.9, minZ: 0.05, maxZ: 1.05 },
    // Horology workbench (x=1.95, z=-2.52)
    { minX: 1.05, maxX: 2.85, minZ: -2.85, maxZ: -2.15 },
    // Diagnostic terminal (x=-1.95, z=-2.3)
    { minX: -2.5, maxX: -1.4, minZ: -2.75, maxZ: -1.85 },
    // Stacked crates (x=2.4, z=2.25)
    { minX: 2.0, maxX: 3.1, minZ: 1.85, maxZ: 2.7 },
    // Tree planter (x=4.1, z=1.5)
    { minX: 3.4, maxX: 4.8, minZ: 0.8, maxZ: 2.2 },
  ],
  station_alley: [
    // Shelter glass back wall
    { minX: -1.0, maxX: 3.6, minZ: -2.55, maxZ: -2.15 },
    // Side glass barrier
    { minX: -4.7, maxX: -2.1, minZ: -2.55, maxZ: -2.15 },
    // Station bench (x=1.5, z=-1.42)
    { minX: 0.4, maxX: 2.6, minZ: -1.72, maxZ: -1.12 },
    // Trash bin
    { minX: 2.8, maxX: 3.3, minZ: -1.75, maxZ: -1.25 },
    // Ticket kiosk (x=-3.15, z=-1.6)
    { minX: -3.7, maxX: -2.6, minZ: -2.05, maxZ: -1.15 },
    // Streetlamp posts
    { minX: -4.15, maxX: -3.55, minZ: 1.05, maxZ: 1.65 },
    { minX: 3.65, maxX: 4.25, minZ: -2.85, maxZ: -2.25 },
    // Stacked crates (x=2.65, z=1.75)
    { minX: 2.2, maxX: 3.25, minZ: 1.35, maxZ: 2.2 },
    // Tree planter (x=4.25, z=0.8)
    { minX: 3.6, maxX: 4.9, minZ: 0.2, maxZ: 1.45 },
  ],
  glass_study: [
    // Back glass wall (z = -2.9)
    { minX: -3.95, maxX: 3.55, minZ: -3.05, maxZ: -2.75 },
    // Left glass wall (x = -3.9, z in [-2.9, 1.9])
    { minX: -4.05, maxX: -3.75, minZ: -2.9, maxZ: 1.9 },
    // Right glass wall (x = 3.5, z in [-2.9, 1.1] — keeps front access open!)
    { minX: 3.35, maxX: 3.65, minZ: -2.9, maxZ: 1.1 },
    // Mahogany executive desk (x=0, z=-0.3, w=2.72, d=1.2)
    { minX: -1.38, maxX: 1.38, minZ: -0.92, maxZ: 0.32 },
    // High-back executive swivel chair (x=0, z=-1.25)
    { minX: -0.42, maxX: 0.42, minZ: -1.62, maxZ: -0.88 },
    // Bookshelf wall (x=1.85, z=-2.52, w=2.4, d=0.56)
    { minX: 0.62, maxX: 3.1, minZ: -2.88, maxZ: -2.18 },
    // Audit terminal (x=-2.55, z=-2.05)
    { minX: -3.05, maxX: -2.05, minZ: -2.45, maxZ: -1.65 },
    // Side credenza (x=2.65, z=0.65, w=0.82, d=1.72)
    { minX: 2.22, maxX: 3.1, minZ: -0.22, maxZ: 1.52 },
    // Corner floor lamp (x=-3.15, z=1.65)
    { minX: -3.45, maxX: -2.85, minZ: 1.35, maxZ: 1.95 },
    // Executive planter (x=4.25, z=1.75)
    { minX: 3.65, maxX: 4.85, minZ: 1.15, maxZ: 2.35 },
  ],
};

function expand(box: ObstacleBox, pad: number): ObstacleBox {
  return {
    minX: box.minX - pad,
    maxX: box.maxX + pad,
    minZ: box.minZ - pad,
    maxZ: box.maxZ + pad,
  };
}

export function getPaddedObstacles(theme: IslandTheme): ObstacleBox[] {
  return RAW_OBSTACLES[theme].map((b) => expand(b, CLEARANCE));
}

function insideBox(x: number, z: number, box: ObstacleBox): boolean {
  return x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
}

export function isWalkable(x: number, z: number, obstacles: ObstacleBox[]): boolean {
  if (x < MIN_X || x > MAX_X || z < MIN_Z || z > MAX_Z) return false;
  for (const box of obstacles) {
    if (insideBox(x, z, box)) return false;
  }
  return true;
}

function toGrid(x: number, z: number): [number, number] {
  return [
    Math.round((x - MIN_X) / GRID_STEP),
    Math.round((z - MIN_Z) / GRID_STEP),
  ];
}

function toWorld(gx: number, gz: number): [number, number] {
  return [
    Number((MIN_X + gx * GRID_STEP).toFixed(3)),
    Number((MIN_Z + gz * GRID_STEP).toFixed(3)),
  ];
}

const GRID_W = Math.round((MAX_X - MIN_X) / GRID_STEP);
const GRID_H = Math.round((MAX_Z - MIN_Z) / GRID_STEP);

/**
 * Snaps an arbitrary (possibly inside-desk/wall) coordinate to the nearest walkable tile.
 * Uses actorIndex to gently nudge tie-breaking so stacked characters separate naturally.
 */
export function snapToWalkable(
  theme: IslandTheme,
  x: number,
  z: number,
  actorIndex = 0
): [number, number] {
  const obstacles = getPaddedObstacles(theme);
  const cx = Math.max(MIN_X, Math.min(MAX_X, x));
  const cz = Math.max(MIN_Z, Math.min(MAX_Z, z));
  if (isWalkable(cx, cz, obstacles)) {
    return [Number(cx.toFixed(3)), Number(cz.toFixed(3))];
  }

  const biasAngle = (actorIndex * 2.1) % (Math.PI * 2);
  let best: [number, number] = [0, 1.8];
  let bestScore = Infinity;

  for (let gx = 0; gx <= GRID_W; gx++) {
    for (let gz = 0; gz <= GRID_H; gz++) {
      const [wx, wz] = toWorld(gx, gz);
      if (!isWalkable(wx, wz, obstacles)) continue;
      const dx = wx - cx;
      const dz = wz - cz;
      const dist = Math.hypot(dx, dz);
      // Slight directional bias per actor index avoids actors snapping onto identical spots
      const dirBonus = (Math.cos(biasAngle) * dx + Math.sin(biasAngle) * dz) * -0.06;
      const score = dist + dirBonus;
      if (score < bestScore) {
        bestScore = score;
        best = [wx, wz];
      }
    }
  }
  return best;
}

function hasClearLine(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  obstacles: ObstacleBox[]
): boolean {
  const dist = Math.hypot(x1 - x0, z1 - z0);
  const steps = Math.max(2, Math.ceil(dist / 0.14));
  for (let i = 1; i < steps; i++) {
    const a = i / steps;
    const x = x0 + (x1 - x0) * a;
    const z = z0 + (z1 - z0) * a;
    if (!isWalkable(x, z, obstacles)) return false;
  }
  return true;
}

function smoothPath(pts: Array<[number, number]>, obstacles: ObstacleBox[]): Array<[number, number]> {
  if (pts.length <= 2) return pts;
  const out: Array<[number, number]> = [pts[0]];
  let curr = 0;
  while (curr < pts.length - 1) {
    let next = pts.length - 1;
    while (next > curr + 1) {
      if (hasClearLine(pts[curr][0], pts[curr][1], pts[next][0], pts[next][1], obstacles)) {
        break;
      }
      next--;
    }
    out.push(pts[next]);
    curr = next;
  }
  return out;
}

/**
 * 8-directional A* pathfinder across the island's obstacle grid, smoothed with line-of-sight pruning.
 */
export function findWalkablePath(
  theme: IslandTheme,
  start: [number, number],
  end: [number, number]
): Array<[number, number]> {
  const obstacles = getPaddedObstacles(theme);
  if (Math.hypot(end[0] - start[0], end[1] - start[1]) < 0.08) {
    return [start];
  }
  if (hasClearLine(start[0], start[1], end[0], end[1], obstacles)) {
    return [start, end];
  }

  const [sx, sz] = toGrid(start[0], start[1]);
  const [ex, ez] = toGrid(end[0], end[1]);
  const key = (gx: number, gz: number) => `${gx},${gz}`;

  const open: Array<{ gx: number; gz: number; f: number }> = [
    { gx: sx, gz: sz, f: Math.hypot(ex - sx, ez - sz) },
  ];
  const gScore = new Map<string, number>([[key(sx, sz), 0]]);
  const cameFrom = new Map<string, string>();
  const closed = new Set<string>();

  const dirs: Array<[number, number, number]> = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, Math.SQRT2],
    [1, -1, Math.SQRT2],
    [-1, 1, Math.SQRT2],
    [-1, -1, Math.SQRT2],
  ];

  let foundKey: string | null = null;
  let guard = 0;

  while (open.length > 0 && guard < 1200) {
    guard++;
    open.sort((a, b) => a.f - b.f);
    const curr = open.shift()!;
    const ck = key(curr.gx, curr.gz);
    if (closed.has(ck)) continue;
    closed.add(ck);

    if (curr.gx === ex && curr.gz === ez) {
      foundKey = ck;
      break;
    }

    const currG = gScore.get(ck) ?? Infinity;
    for (const [dx, dz, cost] of dirs) {
      const nx = curr.gx + dx;
      const nz = curr.gz + dz;
      if (nx < 0 || nx > GRID_W || nz < 0 || nz > GRID_H) continue;
      const nk = key(nx, nz);
      if (closed.has(nk)) continue;

      const [wx, wz] = toWorld(nx, nz);
      if ((nx !== ex || nz !== ez) && !isWalkable(wx, wz, obstacles)) continue;

      // Prevent cutting corners diagonally through obstacles
      if (dx !== 0 && dz !== 0) {
        const [wx1, wz1] = toWorld(curr.gx + dx, curr.gz);
        const [wx2, wz2] = toWorld(curr.gx, curr.gz + dz);
        if (!isWalkable(wx1, wz1, obstacles) || !isWalkable(wx2, wz2, obstacles)) continue;
      }

      const tentative = currG + cost;
      if (tentative < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, ck);
        gScore.set(nk, tentative);
        open.push({ gx: nx, gz: nz, f: tentative + Math.hypot(ex - nx, ez - nz) });
      }
    }
  }

  if (!foundKey) {
    return [start, end];
  }

  const raw: Array<[number, number]> = [];
  let cursor: string | undefined = foundKey;
  while (cursor) {
    const [gxStr, gzStr] = cursor.split(",");
    raw.push(toWorld(Number(gxStr), Number(gzStr)));
    cursor = cameFrom.get(cursor);
  }
  raw.reverse();
  raw[0] = start;
  raw[raw.length - 1] = end;
  return smoothPath(raw, obstacles);
}

const ISLAND_WAYPOINTS: Record<IslandTheme, Array<[number, number]>> = {
  watch_shop: [
    [-3.8, 1.15],
    [-1.6, 1.6],
    [-1.6, -1.0],
    [2.4, -0.8],
  ],
  station_alley: [
    [-3.2, 0.8],
    [-1.2, 0.6],
    [1.2, 0.5],
    [2.6, -0.4],
  ],
  glass_study: [
    [-2.2, 1.8],
    [-2.2, -0.6],
    [1.4, 1.5],
    [1.6, -1.2],
  ],
};

/**
 * Expands an actor's raw keyframes into a collision-free, A*-routed track
 * spanning the exact original time range with natural forward-facing walking yaw.
 * Ensures living actors always have a real visible path even if AI keyframes overlap.
 */
export function buildRoutedTrack(
  track: ActorTrack,
  theme: IslandTheme,
  actorIndex = 0
): ActorTrack {
  const sorted = [...track.keyframes].sort((a, b) => a.t - b.t);
  if (sorted.length < 2) return track;

  const snapped: ActorKeyframe[] = sorted.map((kf) => {
    const [sx, sz] = snapToWalkable(theme, kf.x, kf.z, actorIndex);
    return { ...kf, x: sx, z: sz };
  });

  // Compute raw travel distance across keyframes
  let rawDist = 0;
  for (let i = 0; i < snapped.length - 1; i++) {
    rawDist += Math.hypot(snapped[i + 1].x - snapped[i].x, snapped[i + 1].z - snapped[i].z);
  }
  const allFallen = snapped.every((k) => k.pose === "fallen");
  if (track.role === "detective") {
    // Detective is anchored to the player's control, not the rewind timeline
    const endKf = snapped[snapped.length - 1];
    const startT = snapped[0].t;
    return {
      ...track,
      keyframes: [
        { ...endKf, t: startT, pose: "standing" },
        { ...endKf, pose: "standing" },
      ],
    };
  }
  if (track.role !== "victim" && !allFallen && rawDist < 0.9) {
    const anchors = ISLAND_WAYPOINTS[theme];
    const endKf = snapped[snapped.length - 1];
    // Pick the farthest clean anchor matching actorIndex offset
    let chosen = anchors[actorIndex % anchors.length];
    if (Math.hypot(chosen[0] - endKf.x, chosen[1] - endKf.z) < 1.2) {
      chosen = anchors[(actorIndex + 2) % anchors.length];
    }
    const [ax, az] = snapToWalkable(theme, chosen[0], chosen[1], actorIndex);
    snapped[0] = { ...snapped[0], x: ax, z: az, pose: "walking" };
    // Keep any middle keyframes from blocking the clean route
    if (snapped.length > 2) {
      snapped.splice(1, snapped.length - 2);
    }
  }

  const expanded: ActorKeyframe[] = [];

  for (let i = 0; i < snapped.length - 1; i++) {
    const k0 = snapped[i];
    const k1 = snapped[i + 1];
    const path = findWalkablePath(theme, [k0.x, k0.z], [k1.x, k1.z]);

    // Preserve stationary endpoints cleanly when start and end occupy the same cell
    if (path.length === 1) {
      if (i === 0) expanded.push(k0);
      expanded.push(k1);
      continue;
    }

    const segLengths: number[] = [];
    let totalLen = 0;
    for (let j = 0; j < path.length - 1; j++) {
      const len = Math.hypot(path[j + 1][0] - path[j][0], path[j + 1][1] - path[j][1]);
      segLengths.push(len);
      totalLen += len;
    }

    let accum = 0;
    for (let j = 0; j < path.length; j++) {
      // Avoid duplicating boundary vertex shared with previous segment
      if (i > 0 && j === 0) continue;
      const frac = totalLen > 1e-4 ? accum / totalLen : j / Math.max(1, path.length - 1);
      const tVal = k0.t + (k1.t - k0.t) * frac;

      let yaw = j === path.length - 1 ? k1.yaw : k0.yaw;
      if (j < path.length - 1 && segLengths[j] > 0.08) {
        const dx = path[j + 1][0] - path[j][0];
        const dz = path[j + 1][1] - path[j][1];
        yaw = (Math.atan2(dx, dz) * 180) / Math.PI;
      }

      const pose =
        j === path.length - 1
          ? k1.pose
          : segLengths[j] > 0.2 && k0.pose !== "fallen" && k1.pose !== "fallen"
            ? "walking"
            : k0.pose;

      expanded.push({
        t: Number(tVal.toFixed(3)),
        x: path[j][0],
        z: path[j][1],
        yaw: Number(yaw.toFixed(1)),
        pose,
      });

      if (j < segLengths.length) accum += segLengths[j];
    }
  }

  return {
    ...track,
    keyframes: expanded.length >= 2 ? expanded : snapped,
  };
}

export function getPathPoints(track: ActorTrack): Array<[number, number, number]> {
  const out: Array<[number, number, number]> = [];
  for (const kf of track.keyframes) {
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(kf.x - prev[0], kf.z - prev[2]) > 0.05) {
      out.push([kf.x, 0.022, kf.z]);
    }
  }
  return out;
}
