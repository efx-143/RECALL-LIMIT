import { Suspense, useMemo, useRef } from "react";
import { Html, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ActorPose, ActorRole, ActorTrack } from "../types/case";
import { sampleActorAtTime } from "./interpolation";
import { useModelPath } from "./modelManifest";

const ROLE_LABEL: Record<ActorRole, { badge: string; color: string }> = {
  detective: { badge: "YOU", color: "#22d3ee" },
  victim: { badge: "VICTIM", color: "#e2e8f0" },
  salesman: { badge: "SUSPECT", color: "#fb923c" },
  insider: { badge: "INSIDER", color: "#ef4444" },
};

interface ActorFigureProps {
  role: ActorRole;
  accentColor: string;
  pose: ActorPose;
  stridePhase?: number;
  highlighted?: boolean;
  ghostOpacity?: number;
  ghostColor?: string;
  onSelect?: () => void;
}

const ROLE_PALETTE: Record<ActorRole, { coat: string; trim: string; skin: string; hair: string }> = {
  detective: { coat: "#2c364d", trim: "#22d3ee", skin: "#e6c6b3", hair: "#1a1f2e" },
  salesman: { coat: "#3b3e4f", trim: "#fb923c", skin: "#dfc0ab", hair: "#2b2421" },
  insider: { coat: "#1a1d28", trim: "#ef4444", skin: "#e2c3b0", hair: "#14161e" },
  victim: { coat: "#454e63", trim: "#cbd5e1", skin: "#d6c3bc", hair: "#33394a" },
};

/**
 * Stylized low-poly smooth clay-matte 3D character figure grounded with exact foot soles at y = 0.
 * Features optional crisp white Fresnel rim selection glow + square floor tile anchor (Timelie signature).
 */
export function ActorFigure({
  role,
  accentColor,
  pose,
  stridePhase = 0,
  highlighted = false,
  ghostOpacity = 1,
  ghostColor,
  onSelect,
}: ActorFigureProps) {
  const palette = ROLE_PALETTE[role];
  const isGhost = ghostOpacity < 0.99;
  const bodyColor = ghostColor ?? palette.coat;
  const skinColor = ghostColor ?? palette.skin;
  const hairColor = ghostColor ?? palette.hair;
  const trimColor = ghostColor ?? accentColor ?? palette.trim;

  const walkSwing = pose === "walking" ? Math.sin(stridePhase) * 0.42 : 0;
  const torsoTilt =
    pose === "leaning" ? 0.34 : pose === "clutching_head" ? 0.24 : pose === "reaching" ? 0.2 : 0;
  const leftArmX =
    pose === "clutching_head"
      ? -2.15
      : pose === "reaching"
        ? -1.2
        : pose === "walking"
          ? -walkSwing * 0.7
          : -0.06;
  const rightArmX =
    pose === "clutching_head"
      ? -2.15
      : pose === "reaching"
        ? -1.45
        : pose === "walking"
          ? walkSwing * 0.7
          : -0.06;
  const leftArmZ = pose === "clutching_head" ? 0.42 : 0.12;
  const rightArmZ = pose === "clutching_head" ? -0.42 : -0.12;

  // Fallen pose rests cleanly along floor without sinking below y = 0
  const figureGroupProps =
    pose === "fallen"
      ? { position: [0, 0.2, 0] as [number, number, number], rotation: [-Math.PI / 2, 0, 0.2] as [number, number, number] }
      : { position: [0, 0, 0] as [number, number, number], rotation: [0, 0, 0] as [number, number, number] };

  const rimMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: new THREE.Color(ghostColor ?? "#ffffff") },
          uPower: { value: ghostColor ? 1.8 : 2.1 },
          uIntensity: { value: ghostColor ? 0.8 : 0.95 },
        },
        vertexShader: `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
            vNormal = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uPower;
          uniform float uIntensity;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float rim = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), uPower);
            gl_FragColor = vec4(uColor, rim * uIntensity);
          }
        `,
      }),
    [ghostColor]
  );

  const matProps = isGhost
    ? { transparent: true, opacity: ghostOpacity, depthWrite: false, roughness: 0.7 }
    : { roughness: 0.78, metalness: 0.06 };

  return (
    <group
      onClick={(e) => {
        if (onSelect) {
          e.stopPropagation();
          onSelect();
        }
      }}
    >
      {/* Luminous white square/diamond floor anchor directly beneath focal/selected character */}
      {!isGhost && (
        <group position={[0, 0.008, 0]}>
          {/* Ground contact shadow disc */}
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[pose === "fallen" ? 0.62 : 0.36, 20]} />
            <meshBasicMaterial color="#090b12" transparent opacity={0.48} depthWrite={false} />
          </mesh>
          {highlighted && (
            <>
              <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
                <planeGeometry args={[0.58, 0.58]} />
                <meshBasicMaterial color="#ffffff" transparent opacity={0.92} />
              </mesh>
              <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
                <planeGeometry args={[0.38, 0.38]} />
                <meshBasicMaterial color={accentColor} transparent opacity={0.95} />
              </mesh>
            </>
          )}
        </group>
      )}

      {/* Articulated figure (foot soles aligned precisely at y = 0 when upright) */}
      <group {...figureGroupProps}>
        {/* Left Leg (hip at y=0.66, bottom at y=0.0) */}
        <group position={[-0.1, 0.66, 0]} rotation={[walkSwing, 0, 0]}>
          <mesh position={[0, -0.3, 0]} castShadow={!isGhost}>
            <boxGeometry args={[0.13, 0.6, 0.14]} />
            <meshStandardMaterial color={isGhost ? bodyColor : "#19202f"} {...matProps} />
          </mesh>
          <mesh position={[0, -0.62, 0.03]} castShadow={!isGhost}>
            <boxGeometry args={[0.135, 0.08, 0.2]} />
            <meshStandardMaterial color={isGhost ? bodyColor : "#111520"} {...matProps} />
          </mesh>
        </group>

        {/* Right Leg */}
        <group position={[0.1, 0.66, 0]} rotation={[-walkSwing, 0, 0]}>
          <mesh position={[0, -0.3, 0]} castShadow={!isGhost}>
            <boxGeometry args={[0.13, 0.6, 0.14]} />
            <meshStandardMaterial color={isGhost ? bodyColor : "#19202f"} {...matProps} />
          </mesh>
          <mesh position={[0, -0.62, 0.03]} castShadow={!isGhost}>
            <boxGeometry args={[0.135, 0.08, 0.2]} />
            <meshStandardMaterial color={isGhost ? bodyColor : "#111520"} {...matProps} />
          </mesh>
        </group>

        {/* Upper Body Pivot */}
        <group position={[0, 0.68, 0]} rotation={[torsoTilt, 0, 0]}>
          {/* Tapered clay-matte coat/torso */}
          <mesh position={[0, 0.31, 0]} castShadow={!isGhost}>
            <cylinderGeometry args={[0.21, 0.27, 0.68, 8]} />
            <meshStandardMaterial color={bodyColor} {...matProps} />
          </mesh>

          {/* White Fresnel rim aura on selected / highlighted / ghost actors */}
          {(highlighted || isGhost) && (
            <mesh position={[0, 0.34, 0]} scale={[1.1, 1.07, 1.1]} material={rimMat}>
              <cylinderGeometry args={[0.22, 0.29, 0.72, 10]} />
            </mesh>
          )}

          {/* Role Signature Accent: Detective upturned cyan collar / Salesman amber scarf / Insider crimson tie */}
          {role === "detective" && (
            <mesh position={[0, 0.62, -0.02]} castShadow={!isGhost}>
              <cylinderGeometry args={[0.19, 0.21, 0.13, 8, 1, true]} />
              <meshStandardMaterial
                color={trimColor}
                emissive={trimColor}
                emissiveIntensity={isGhost ? 0.4 : 0.75}
                side={THREE.DoubleSide}
                {...matProps}
              />
            </mesh>
          )}
          {role === "salesman" && (
            <group>
              <mesh position={[0, 0.59, 0]} castShadow={!isGhost}>
                <torusGeometry args={[0.17, 0.055, 8, 12]} />
                <meshStandardMaterial color={trimColor} {...matProps} />
              </mesh>
              {/* Satchel strap */}
              <mesh position={[0.02, 0.34, 0.16]} rotation={[0, 0, -0.62]} castShadow={!isGhost}>
                <boxGeometry args={[0.05, 0.56, 0.04]} />
                <meshStandardMaterial color={isGhost ? bodyColor : "#6e4730"} {...matProps} />
              </mesh>
            </group>
          )}
          {role === "insider" && (
            <mesh position={[0, 0.43, 0.21]} castShadow={!isGhost}>
              <boxGeometry args={[0.06, 0.28, 0.03]} />
              <meshStandardMaterial
                color={trimColor}
                emissive={trimColor}
                emissiveIntensity={isGhost ? 0.5 : 0.45}
                {...matProps}
              />
            </mesh>
          )}

          {/* Left Arm */}
          <group position={[-0.25, 0.56, 0]} rotation={[leftArmX, 0, leftArmZ]}>
            <mesh position={[0, -0.22, 0]} castShadow={!isGhost}>
              <capsuleGeometry args={[0.06, 0.34, 4, 8]} />
              <meshStandardMaterial color={bodyColor} {...matProps} />
            </mesh>
          </group>

          {/* Right Arm */}
          <group position={[0.25, 0.56, 0]} rotation={[rightArmX, 0, rightArmZ]}>
            <mesh position={[0, -0.22, 0]} castShadow={!isGhost}>
              <capsuleGeometry args={[0.06, 0.34, 4, 8]} />
              <meshStandardMaterial color={bodyColor} {...matProps} />
            </mesh>
          </group>

          {/* Head */}
          <group position={[0, 0.78, 0]}>
            <mesh castShadow={!isGhost}>
              <icosahedronGeometry args={[0.175, 1]} />
              <meshStandardMaterial color={skinColor} {...matProps} />
            </mesh>
            {/* Stylized hair cap */}
            <mesh position={[0, 0.06, -0.03]} castShadow={!isGhost}>
              <icosahedronGeometry args={[0.17, 0]} />
              <meshStandardMaterial color={hairColor} flatShading {...matProps} />
            </mesh>
            {(highlighted || isGhost) && (
              <mesh scale={1.16} material={rimMat}>
                <icosahedronGeometry args={[0.18, 1]} />
              </mesh>
            )}
          </group>
        </group>
      </group>
    </group>
  );
}

interface StylizedActorProps {
  track: ActorTrack;
  timePct: number;
  timeDelta: number;
  selected?: boolean;
  onSelect?: () => void;
}

interface RigPivots {
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  head: THREE.Group;
}

const LEG_L_MATCH = ["sole_L", "heel_L", "boot_body_L", "toe_cap_L", "ankle_L", "calf_L", "knee_L", "thigh_L", "Shoe_Left", "Leg_Left", "Sneaker_Left_Upper", "Sneaker_Left_Sole"];
const LEG_R_MATCH = ["sole_R", "heel_R", "boot_body_R", "toe_cap_R", "ankle_R", "calf_R", "knee_R", "thigh_R", "Shoe_Right", "Leg_Right", "Sneaker_Right_Upper", "Sneaker_Right_Sole"];
const ARM_L_MATCH = ["upper_arm_L", "elbow_L", "forearm_L", "cuff_L", "hand_L", "thumb_L", "wrist_watch", "Arm_Left_Sleeve", "Hand_Left"];
const ARM_R_MATCH = [
  "upper_arm_R",
  "elbow_R",
  "forearm_R",
  "cuff_R",
  "hand_R",
  "thumb_R",
  "tablet_body",
  "tablet_screen",
  "Arm_Right_Sleeve",
  "Hand_Right",
  "MagnifyingGlass_Handle",
  "MagnifyingGlass_Brass",
  "MagnifyingGlass_Lens",
  "Briefcase",
  "Briefcase_Hardware",
];
const HEAD_MATCH = [
  "head",
  "nose",
  "ear_",
  "eye_",
  "brow_",
  "lip_",
  "mouth_",
  "mustache_",
  "beard_",
  "hair_",
  "sideburn_",
  "fedora_",
  "glass_",
  "Head",
  "Hair_And_Brows",
  "Eyes",
  "Glasses",
  "FedoraHat",
  "FedoraBand",
];
const SKIP_OUTLINE_PREFIXES = [
  "eye_",
  "lip_",
  "mouth_",
  "glass_",
  "brow_",
  "nose_",
  "mustache_",
  "beard_",
  "Eyes",
  "Glasses",
  "MagnifyingGlass_Lens",
];

function matchesAny(name: string, prefixes: string[]): boolean {
  return prefixes.some((p) => (p.endsWith("_") ? name.startsWith(p) : name === p));
}

/**
 * Reparents named .glb sub-meshes into anatomical pivot groups (legs, arms, head)
 * while compensating positions so rest pose stays mathematically invariant.
 */
function rigClonedGlb(root: THREE.Object3D): RigPivots {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const height = Math.max(0.1, box.max.y - box.min.y);
  const k = height / 1.9; // matches normalized generator space

  const makePivot = (name: string, y: number): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(0, y * k, 0);
    return g;
  };

  const legL = makePivot("pivot_legL", 0.86);
  const legR = makePivot("pivot_legR", 0.86);
  const armL = makePivot("pivot_armL", 1.40);
  const armR = makePivot("pivot_armR", 1.40);
  const head = makePivot("pivot_head", 1.52);

  // Collect direct named objects before mutating hierarchy
  const buckets: Array<[THREE.Group, THREE.Object3D[]]> = [
    [legL, []],
    [legR, []],
    [armL, []],
    [armR, []],
    [head, []],
  ];

  const allNodes: THREE.Object3D[] = [];
  root.traverse((obj) => {
    if (obj !== root && obj.name) allNodes.push(obj);
  });

  const assigned = new Set<THREE.Object3D>();
  for (const obj of allNodes) {
    // Only take top-most named part (avoid double-reparenting a Mesh inside its node Group)
    if (obj.parent && assigned.has(obj.parent)) continue;
    const n = obj.name;
    if (matchesAny(n, LEG_L_MATCH)) {
      buckets[0][1].push(obj);
      assigned.add(obj);
    } else if (matchesAny(n, LEG_R_MATCH)) {
      buckets[1][1].push(obj);
      assigned.add(obj);
    } else if (matchesAny(n, ARM_L_MATCH)) {
      buckets[2][1].push(obj);
      assigned.add(obj);
    } else if (matchesAny(n, ARM_R_MATCH)) {
      buckets[3][1].push(obj);
      assigned.add(obj);
    } else if (matchesAny(n, HEAD_MATCH)) {
      buckets[4][1].push(obj);
      assigned.add(obj);
    }
  }

  for (const [pivot, items] of buckets) {
    root.add(pivot);
    pivot.updateMatrixWorld(true);
    for (const item of items) {
      pivot.attach(item);
    }
  }

  return { legL, legR, armL, armR, head };
}

function applyRigPose(
  rig: RigPivots,
  pose: ActorPose,
  isMoving: boolean,
  stridePhase: number,
  t: number,
  seed: number
): void {
  if (pose === "fallen") {
    rig.legL.rotation.set(0, 0, 0);
    rig.legR.rotation.set(0, 0, 0);
    rig.armL.rotation.set(0, 0, 0.25);
    rig.armR.rotation.set(0, 0, -0.25);
    rig.head.rotation.set(0, 0.15, 0);
    return;
  }

  if (isMoving) {
    const legSwing = Math.sin(stridePhase) * 0.52;
    const armSwing = Math.sin(stridePhase) * 0.42;
    rig.legL.rotation.set(legSwing, 0, 0);
    rig.legR.rotation.set(-legSwing, 0, 0);
    rig.armL.rotation.set(-armSwing, 0, 0.05);
    rig.armR.rotation.set(armSwing, 0, -0.05);
    rig.head.rotation.set(0.05, Math.sin(stridePhase * 0.5) * 0.08, 0);
    return;
  }

  // Alive idle motion even while paused!
  rig.legL.rotation.set(0, 0, 0);
  rig.legR.rotation.set(0, 0, 0);
  const idleSway = Math.sin(t * 1.45 + seed) * 0.055;
  const idleLook = Math.sin(t * 0.85 + seed * 1.7) * 0.26;

  if (pose === "clutching_head") {
    rig.armL.rotation.set(-1.95, 0, 0.34);
    rig.armR.rotation.set(-1.95, 0, -0.34);
    rig.head.rotation.set(0.24, Math.sin(t * 10 + seed) * 0.12, 0);
  } else if (pose === "reaching" || pose === "leaning") {
    rig.armL.rotation.set(-0.2 + idleSway, 0, 0.08);
    rig.armR.rotation.set(-1.05 - idleSway, 0, -0.08);
    rig.head.rotation.set(0.12, idleLook * 0.5, 0);
  } else {
    rig.armL.rotation.set(idleSway, 0, 0.04);
    rig.armR.rotation.set(-idleSway, 0, -0.04);
    rig.head.rotation.set(Math.sin(t * 0.6 + seed) * 0.05, idleLook, 0);
  }
}

function OptionalGlbActor({
  url,
  pose,
  isMoving,
  stridePhase,
  highlighted,
  accentColor,
  seed,
}: {
  url: string;
  pose: ActorPose;
  isMoving: boolean;
  stridePhase: number;
  highlighted: boolean;
  accentColor: string;
  seed: number;
}) {
  const { scene } = useGLTF(url);
  const groupRef = useRef<THREE.Group>(null);
  const { clone, outlineClone, rig, outlineRig } = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    const box = new THREE.Box3().setFromObject(c);
    const yShift = isFinite(box.min.y) ? -box.min.y : 0;
    c.position.y += yShift;

    // Bright white inverted-hull silhouette outline (Timelie selection signifier)
    const out = scene.clone(true);
    const outMat = new THREE.MeshBasicMaterial({
      color: "#ffffff",
      side: THREE.BackSide,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    out.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        const name = obj.name || "";
        const parentName = obj.parent?.name || "";
        if (SKIP_OUTLINE_PREFIXES.some((p) => name.startsWith(p) || parentName.startsWith(p))) {
          mesh.visible = false;
          return;
        }
        mesh.material = outMat;
        mesh.scale.multiplyScalar(1.045);
        mesh.castShadow = false;
        mesh.receiveShadow = false;
      }
    });
    out.position.y += yShift;

    const r = rigClonedGlb(c);
    const or = rigClonedGlb(out);
    return { clone: c, outlineClone: out, rig: r, outlineRig: or };
  }, [scene]);

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.elapsedTime;
    if (pose === "fallen") {
      groupRef.current.position.y = 0.2;
      groupRef.current.rotation.set(-Math.PI / 2, 0, 0.22);
    } else if (isMoving) {
      groupRef.current.position.y = Math.abs(Math.sin(stridePhase)) * 0.068;
      groupRef.current.rotation.set(0.08, 0, Math.sin(stridePhase) * 0.04);
    } else if (pose === "clutching_head") {
      groupRef.current.position.y = 0;
      groupRef.current.rotation.set(0.2, 0, Math.sin(t * 14 + seed) * 0.025);
    } else if (pose === "leaning") {
      groupRef.current.position.y = 0;
      groupRef.current.rotation.set(0.22, 0, 0);
    } else if (pose === "reaching") {
      groupRef.current.position.y = 0;
      groupRef.current.rotation.set(0.14, 0, 0);
    } else {
      groupRef.current.position.y = Math.sin(t * 1.9 + seed) * 0.015;
      groupRef.current.rotation.set(0, 0, 0);
    }

    applyRigPose(rig, pose, isMoving, stridePhase, t, seed);
    applyRigPose(outlineRig, pose, isMoving, stridePhase, t, seed);
  });

  const isFallen = pose === "fallen";
  const ringColor = highlighted ? "#ffffff" : accentColor;

  return (
    <group>
      {/* Clean ground contact shadow + crisp diamond floor anchor */}
      <group position={[0, 0.008, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[isFallen ? 0.72 : 0.42, 24]} />
          <meshBasicMaterial color="#070910" transparent opacity={0.56} depthWrite={false} />
        </mesh>
        {highlighted && (
          <>
            <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
              <ringGeometry args={[0.33, 0.39, 4]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.94} />
            </mesh>
            <mesh position={[0, 0.006, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
              <planeGeometry args={[0.24, 0.24]} />
              <meshBasicMaterial color={ringColor} transparent opacity={0.34} depthWrite={false} />
            </mesh>
          </>
        )}
      </group>
      {/* Subtle sculptural rim light on active/highlighted character */}
      {highlighted && (
        <pointLight position={[0.4, 2.35, 0.6]} intensity={0.55} color="#e0f2fe" distance={3.4} />
      )}
      <group ref={groupRef}>
        <primitive object={clone} />
        {highlighted && <primitive object={outlineClone} />}
      </group>
    </group>
  );
}

export interface ActorPoseOverride {
  x: number;
  z: number;
  yawRad: number;
  stridePhase: number;
  moving: boolean;
}

export function StylizedActor({
  track,
  timePct,
  timeDelta,
  selected = false,
  override,
  modelKeyOverride,
  onSelect,
}: StylizedActorProps & { override?: ActorPoseOverride | null; modelKeyOverride?: string | null }) {
  const rootRef = useRef<THREE.Group>(null);
  const sampled = sampleActorAtTime(track, timePct);
  const current = override
    ? {
        x: override.x,
        z: override.z,
        yawRad: override.yawRad,
        pose: (override.moving ? "walking" : "standing") as ActorPose,
        stridePhase: override.stridePhase,
        speed: override.moving ? 0.1 : 0,
      }
    : sampled;
  const isMoving = Boolean(
    override?.moving || (current.pose !== "fallen" && (current.speed > 0.008 || current.pose === "walking"))
  );
  const isDetective = track.role === "detective";
  const highlighted = selected || isDetective;
  const isScrubbing = Math.abs(timeDelta) > 0.05;
  const glbPath = useModelPath(modelKeyOverride ?? `char_${track.role}`);
  const seed = useMemo(
    () => track.id.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0) * 0.37,
    [track.id]
  );

  // Subtle idle breathing bob + smooth turn-toward-scene for stationary detective
  const smoothYawRef = useRef<number | null>(null);
  useFrame((state, dt) => {
    if (!rootRef.current) return;
    if (current.pose === "fallen") {
      rootRef.current.scale.set(1, 1, 1);
      rootRef.current.rotation.y = current.yawRad;
      smoothYawRef.current = current.yawRad;
    } else {
      const bob = 1 + Math.sin(state.clock.elapsedTime * 2.1 + seed) * 0.012;
      rootRef.current.scale.set(1, bob, 1);
      if (isDetective && !isMoving) {
        if (smoothYawRef.current === null) {
          smoothYawRef.current = current.yawRad;
        } else {
          const diff = Math.atan2(
            Math.sin(current.yawRad - smoothYawRef.current),
            Math.cos(current.yawRad - smoothYawRef.current)
          );
          smoothYawRef.current += diff * Math.min(1, dt * 6);
        }
        rootRef.current.rotation.y = smoothYawRef.current;
      } else {
        rootRef.current.rotation.y = current.yawRad;
        smoothYawRef.current = current.yawRad;
      }
    }
  });

  // 3-step translucent echo ghost trail while rewinding/scrubbing (NEVER on detective!)
  const echoOffsets = isScrubbing && !isDetective ? [2.8, 5.6, 8.4] : [];
  const echoDir = timeDelta < 0 ? 1 : -1;

  return (
    <group>
      {echoOffsets.map((off, idx) => {
        const tEcho = Math.max(0, Math.min(100, timePct + off * echoDir));
        const sampled = sampleActorAtTime(track, tEcho);
        if (Math.hypot(sampled.x - current.x, sampled.z - current.z) < 0.08) return null;
        return (
          <group
            key={idx}
            position={[sampled.x, 0, sampled.z]}
            rotation={[0, sampled.yawRad, 0]}
          >
            <ActorFigure
              role={track.role}
              accentColor={track.accent_color}
              pose={sampled.pose}
              stridePhase={sampled.stridePhase}
              ghostOpacity={0.28 - idx * 0.075}
              ghostColor={timeDelta < 0 ? "#22d3ee" : "#d946ef"}
            />
          </group>
        );
      })}

      <group
        ref={rootRef}
        position={[current.x, 0, current.z]}
        onClick={(e) => {
          if (onSelect) {
            e.stopPropagation();
            onSelect();
          }
        }}
      >
        {glbPath ? (
          <Suspense
            fallback={
              <ActorFigure
                role={track.role}
                accentColor={track.accent_color}
                pose={current.pose}
                stridePhase={current.stridePhase}
                highlighted={highlighted}
                onSelect={onSelect}
              />
            }
          >
            <OptionalGlbActor
              url={glbPath}
              pose={current.pose}
              isMoving={isMoving}
              stridePhase={current.stridePhase}
              highlighted={highlighted}
              accentColor={track.accent_color}
              seed={seed}
            />
          </Suspense>
        ) : (
          <ActorFigure
            role={track.role}
            accentColor={track.accent_color}
            pose={current.pose}
            stridePhase={current.stridePhase}
            highlighted={highlighted}
            onSelect={onSelect}
          />
        )}

        {/* Crisp staggered minimal floating character name & role tag */}
        <Html
          position={[
            0,
            current.pose === "fallen"
              ? 0.92
              : track.role === "detective"
                ? 2.26
                : 2.08,
            0,
          ]}
          center
          zIndexRange={[10, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div className={`actor-tag-3d ${track.role}`}>
            <span className="actor-tag-dot" style={{ background: ROLE_LABEL[track.role].color }} />
            <span className="actor-tag-name">{track.name}</span>
            <small>{ROLE_LABEL[track.role].badge}</small>
          </div>
        </Html>
      </group>
    </group>
  );
}
