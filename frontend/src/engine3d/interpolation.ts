import type { ActorKeyframe, ActorPose, ActorTrack, PropKeyframe, PropTrack } from "../types/case";

export interface SampledActor {
  x: number;
  z: number;
  yawRad: number;
  pose: ActorPose;
  stridePhase: number;
  speed: number;
}

export interface SampledProp {
  x: number;
  y: number;
  z: number;
  rotYRad: number;
  visible: boolean;
  state: string;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(v: number): number {
  const c = clamp01(v);
  return c * c * (3 - 2 * c);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngleDeg(a: number, b: number, t: number): number {
  const diff = ((((b - a) % 360) + 540) % 360) - 180;
  return a + diff * t;
}

export function sampleActorAtTime(track: ActorTrack, timePct: number): SampledActor {
  const kfs: ActorKeyframe[] = [...track.keyframes].sort((a, b) => a.t - b.t);
  if (kfs.length === 0) {
    return { x: 0, z: 0, yawRad: 0, pose: "standing", stridePhase: 0, speed: 0 };
  }
  if (timePct <= kfs[0].t) {
    return {
      x: kfs[0].x,
      z: kfs[0].z,
      yawRad: (kfs[0].yaw * Math.PI) / 180,
      pose: kfs[0].pose,
      stridePhase: 0,
      speed: 0,
    };
  }
  const last = kfs[kfs.length - 1];
  if (timePct >= last.t) {
    return {
      x: last.x,
      z: last.z,
      yawRad: (last.yaw * Math.PI) / 180,
      pose: last.pose,
      stridePhase: 0,
      speed: 0,
    };
  }

  let cumulativeDist = 0;
  for (let i = 0; i < kfs.length - 1; i++) {
    const k0 = kfs[i];
    const k1 = kfs[i + 1];
    const segDist = Math.hypot(k1.x - k0.x, k1.z - k0.z);
    if (timePct >= k0.t && timePct <= k1.t) {
      const span = Math.max(k1.t - k0.t, 1e-5);
      const rawAlpha = clamp01((timePct - k0.t) / span);
      const alpha = smoothstep(rawAlpha);
      const x = lerp(k0.x, k1.x, alpha);
      const z = lerp(k0.z, k1.z, alpha);
      const yawDeg = lerpAngleDeg(k0.yaw, k1.yaw, alpha);
      const distHere = cumulativeDist + segDist * alpha;
      const speed = segDist / span;
      return {
        x,
        z,
        yawRad: (yawDeg * Math.PI) / 180,
        pose: rawAlpha < 0.72 ? k0.pose : k1.pose,
        stridePhase: distHere * 4.2,
        speed,
      };
    }
    cumulativeDist += segDist;
  }

  return {
    x: last.x,
    z: last.z,
    yawRad: (last.yaw * Math.PI) / 180,
    pose: last.pose,
    stridePhase: 0,
    speed: 0,
  };
}

export function samplePropAtTime(track: PropTrack, timePct: number): SampledProp {
  const kfs: PropKeyframe[] = [...track.keyframes].sort((a, b) => a.t - b.t);
  if (kfs.length === 0) {
    return { x: 0, y: 0, z: 0, rotYRad: 0, visible: true, state: "idle" };
  }
  if (timePct <= kfs[0].t) {
    return {
      x: kfs[0].x,
      y: kfs[0].y,
      z: kfs[0].z,
      rotYRad: (kfs[0].rot_y * Math.PI) / 180,
      visible: kfs[0].visible,
      state: kfs[0].state,
    };
  }
  const last = kfs[kfs.length - 1];
  if (timePct >= last.t) {
    return {
      x: last.x,
      y: last.y,
      z: last.z,
      rotYRad: (last.rot_y * Math.PI) / 180,
      visible: last.visible,
      state: last.state,
    };
  }

  for (let i = 0; i < kfs.length - 1; i++) {
    const k0 = kfs[i];
    const k1 = kfs[i + 1];
    if (timePct >= k0.t && timePct <= k1.t) {
      const span = Math.max(k1.t - k0.t, 1e-5);
      const rawAlpha = clamp01((timePct - k0.t) / span);
      const alpha = smoothstep(rawAlpha);
      return {
        x: lerp(k0.x, k1.x, alpha),
        y: lerp(k0.y, k1.y, alpha),
        z: lerp(k0.z, k1.z, alpha),
        rotYRad: (lerpAngleDeg(k0.rot_y, k1.rot_y, alpha) * Math.PI) / 180,
        visible: rawAlpha < 0.5 ? k0.visible : k1.visible,
        state: rawAlpha < 0.5 ? k0.state : k1.state,
      };
    }
  }

  return {
    x: last.x,
    y: last.y,
    z: last.z,
    rotYRad: (last.rot_y * Math.PI) / 180,
    visible: last.visible,
    state: last.state,
  };
}
