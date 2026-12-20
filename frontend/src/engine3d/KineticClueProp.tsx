import { Suspense, useMemo, useRef } from "react";
import { Html, useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Hotspot, PropTrack } from "../types/case";
import { GlbAsset } from "./GlbAsset";
import { samplePropAtTime } from "./interpolation";
import { useModelPath } from "./modelManifest";
import type { IslandTheme } from "./navigation";

function GlbClock({ url, clockAngle }: { url: string; clockAngle: number }) {
  const { scene } = useGLTF(url);
  const { clone, hourPivot, minPivot } = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    c.updateMatrixWorld(true);

    let hourObj: THREE.Object3D | null = null;
    let minObj: THREE.Object3D | null = null;
    c.traverse((obj) => {
      if (obj.name === "Clock_HourHand") hourObj = obj;
      if (obj.name === "Clock_MinuteHand") minObj = obj;
    });

    const hp = new THREE.Group();
    hp.position.set(0, 0.45, 0.08);
    const mp = new THREE.Group();
    mp.position.set(0, 0.45, 0.086);
    c.add(hp);
    c.add(mp);
    hp.updateMatrixWorld(true);
    mp.updateMatrixWorld(true);
    if (hourObj) hp.attach(hourObj);
    if (minObj) mp.attach(minObj);

    return { clone: c, hourPivot: hp, minPivot: mp };
  }, [scene]);

  hourPivot.rotation.z = -clockAngle * 0.25;
  minPivot.rotation.z = -clockAngle;

  return <primitive object={clone} position={[0, -0.45, 0]} />;
}

interface KineticCluePropProps {
  track: PropTrack;
  timePct: number;
}

export function KineticClueProp({ track, timePct }: KineticCluePropProps) {
  const s = samplePropAtTime(track, timePct);
  const clockUrl = useModelPath("prop_clock");
  if (!s.visible) return null;

  const isClock = track.kind === "clock";
  const clockAngle = (timePct / 100) * Math.PI * 3.2;

  return (
    <group position={[s.x, s.y, s.z]} rotation={[0, s.rotYRad, 0]}>
      {track.kind === "calling_card" && (
        <GlbAsset
          modelKey="prop_calling_card"
          groundToZero
          fallback={
            <group>
              <mesh position={[0, 0.018, 0]} rotation={[0.04, 0, 0.02]} castShadow>
                <boxGeometry args={[0.38, 0.022, 0.22]} />
                <meshStandardMaterial
                  color="#ef4444"
                  emissive="#ef4444"
                  emissiveIntensity={0.85}
                  roughness={0.45}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[0.14, 0.032, 0]}>
                <boxGeometry args={[0.04, 0.01, 0.16]} />
                <meshBasicMaterial color="#ffe4e6" />
              </mesh>
            </group>
          }
        />
      )}

      {track.kind === "cup" && (
        <group rotation={[s.state === "fallen" ? Math.PI / 2 : s.state === "tipped" ? 0.9 : 0, 0, 0]}>
          <GlbAsset
            modelKey="prop_cup"
            groundToZero
            fallback={
              <group>
                <mesh position={[0, 0.08, 0]} castShadow>
                  <cylinderGeometry args={[0.07, 0.055, 0.15, 10]} />
                  <meshStandardMaterial color="#e2e8f0" roughness={0.35} />
                </mesh>
                <mesh position={[0, 0.14, 0]}>
                  <cylinderGeometry args={[0.06, 0.06, 0.015, 10]} />
                  <meshStandardMaterial color="#38bdf8" emissive="#22d3ee" emissiveIntensity={0.7} />
                </mesh>
              </group>
            }
          />
        </group>
      )}

      {isClock && (
        clockUrl ? (
          <Suspense fallback={null}>
            <GlbClock url={clockUrl} clockAngle={clockAngle} />
          </Suspense>
        ) : (
          <group>
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.48, 0.48, 0.08, 24]} />
              <meshStandardMaterial color="#181e2c" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0, 0.045]}>
              <ringGeometry args={[0.41, 0.46, 24]} />
              <meshStandardMaterial
                color="#fb923c"
                emissive="#fb923c"
                emissiveIntensity={1.6}
                toneMapped={false}
              />
            </mesh>
            <mesh position={[0, 0, 0.055]} rotation={[0, 0, -clockAngle * 0.25]}>
              <boxGeometry args={[0.035, 0.24, 0.02]} />
              <meshBasicMaterial color="#ffe7c2" />
            </mesh>
            <mesh position={[0, 0, 0.065]} rotation={[0, 0, -clockAngle]}>
              <boxGeometry args={[0.024, 0.34, 0.02]} />
              <meshBasicMaterial color="#fb923c" />
            </mesh>
          </group>
        )
      )}

      {track.kind === "briefcase" && (
        <GlbAsset
          modelKey="prop_briefcase"
          groundToZero
          fallback={
            <group>
              <mesh position={[0, 0.19, 0]} castShadow>
                <boxGeometry args={[0.52, 0.36, 0.18]} />
                <meshStandardMaterial color="#5c3a28" roughness={0.78} />
              </mesh>
              <mesh position={[0, 0.38, 0]}>
                <boxGeometry args={[0.18, 0.04, 0.05]} />
                <meshStandardMaterial color="#fb923c" emissive="#fb923c" emissiveIntensity={0.45} />
              </mesh>
            </group>
          }
        />
      )}

      {track.kind === "ledger" && (
        <GlbAsset
          modelKey="prop_ledger"
          groundToZero
          fallback={
            <group>
              <mesh position={[0, 0.03, 0]} castShadow>
                <boxGeometry args={[0.48, 0.045, 0.34]} />
                <meshStandardMaterial color="#1f2937" roughness={0.75} />
              </mesh>
              <mesh position={[0, 0.056, 0]}>
                <boxGeometry args={[0.42, 0.01, 0.28]} />
                <meshStandardMaterial color="#d1fae5" emissive="#22c55e" emissiveIntensity={0.45} />
              </mesh>
            </group>
          }
        />
      )}

      {track.kind === "lamp" && (
        <GlbAsset
          modelKey="prop_lamp"
          groundToZero
          fallback={
            <group>
              <mesh position={[0, 0.04, 0]}>
                <cylinderGeometry args={[0.12, 0.14, 0.08, 12]} />
                <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.5} />
              </mesh>
              <mesh position={[0, 0.24, 0]}>
                <cylinderGeometry args={[0.025, 0.025, 0.36, 8]} />
                <meshStandardMaterial color="#94a3b8" roughness={0.35} metalness={0.6} />
              </mesh>
              <mesh position={[0, 0.42, 0.04]} rotation={[0.15, 0, 0]}>
                <boxGeometry args={[0.38, 0.14, 0.2]} />
                <meshStandardMaterial
                  color="#22d3ee"
                  emissive="#22d3ee"
                  emissiveIntensity={2.0}
                  toneMapped={false}
                />
              </mesh>
            </group>
          }
        />
      )}

      {track.kind === "turnstile" && (
        <GlbAsset
          modelKey="prop_turnstile"
          groundToZero
          fallback={
            <group>
              <mesh position={[-0.36, 0.48, 0]} castShadow>
                <boxGeometry args={[0.18, 0.96, 0.72]} />
                <meshStandardMaterial color="#161d2c" roughness={0.68} />
              </mesh>
              <mesh position={[0.36, 0.48, 0]} castShadow>
                <boxGeometry args={[0.18, 0.96, 0.72]} />
                <meshStandardMaterial color="#161d2c" roughness={0.68} />
              </mesh>
              <mesh position={[-0.26, 0.56, 0.37]}>
                <boxGeometry args={[0.04, 0.52, 0.03]} />
                <meshStandardMaterial
                  color={s.state === "alert" ? "#ef4444" : "#22d3ee"}
                  emissive={s.state === "alert" ? "#ef4444" : "#22d3ee"}
                  emissiveIntensity={2.0}
                  toneMapped={false}
                />
              </mesh>
              <mesh position={[0.26, 0.56, 0.37]}>
                <boxGeometry args={[0.04, 0.52, 0.03]} />
                <meshStandardMaterial color="#d946ef" emissive="#d946ef" emissiveIntensity={1.8} toneMapped={false} />
              </mesh>
            </group>
          }
        />
      )}
    </group>
  );
}

interface HotspotPadProps {
  hotspot: Hotspot;
  islandTheme: IslandTheme;
  timePct: number;
  pinned: boolean;
  onPin: (hs: Hotspot) => void;
}

function getHotspotSurfaceY(islandTheme: IslandTheme, x: number, z: number): number {
  if (islandTheme === "glass_study" && x >= -1.4 && x <= 1.4 && z >= -0.95 && z <= 0.35) {
    return 0.86;
  }
  if (islandTheme === "watch_shop" && x >= -0.7 && x <= 1.9 && z >= 0.05 && z <= 1.05) {
    return 1.08;
  }
  return 0.016;
}

/**
 * High-visibility clue hotspot pad with furniture-aware surface elevation,
 * vertical glowing beacon beam, rotating floating diamond, and clickable Html badge.
 */
export function HotspotPad({ hotspot, islandTheme, timePct, pinned, onPin }: HotspotPadProps) {
  const pulseRef = useRef<THREE.Mesh>(null);
  const diamondRef = useRef<THREE.Mesh>(null);
  const active = timePct >= hotspot.t_min - 1 && timePct <= hotspot.t_max + 1;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (pulseRef.current) {
      const s = 1 + Math.sin(t * 3.4 + hotspot.x) * 0.08;
      pulseRef.current.scale.set(s, s, 1);
    }
    if (diamondRef.current) {
      diamondRef.current.rotation.y = t * 1.8 + hotspot.x;
      diamondRef.current.position.y = 0.95 + Math.sin(t * 2.8 + hotspot.z) * 0.08;
    }
  });

  if (!active && !pinned) return null;

  const baseY = getHotspotSurfaceY(islandTheme, hotspot.x, hotspot.z);
  const color = pinned ? "#22c55e" : hotspot.accent_color;

  return (
    <group
      position={[hotspot.x, baseY, hotspot.z]}
      onClick={(e) => {
        e.stopPropagation();
        onPin(hotspot);
      }}
    >
      {/* Chamfered dark pad base */}
      <mesh position={[0, 0.018, 0]} receiveShadow>
        <boxGeometry args={[0.72, 0.036, 0.72]} />
        <meshStandardMaterial color="#181e2c" roughness={0.75} />
      </mesh>
      {/* Glowing perimeter square outline */}
      <mesh ref={pulseRef} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.29, 0.35, 4]} />
        <meshBasicMaterial color={color} transparent opacity={pinned ? 0.85 : 0.96} />
      </mesh>
      {/* Inner hollow rotated diamond core */}
      <mesh position={[0, 0.042, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
        <planeGeometry args={[0.17, 0.17]} />
        <meshBasicMaterial color={pinned ? "#bbf7d0" : "#ffffff"} transparent opacity={0.92} />
      </mesh>

      {/* Vertical neon beacon beam & floating rotating diamond on unpinned clues */}
      {!pinned && (
        <>
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.024, 0.024, 0.95, 10]} />
            <meshBasicMaterial
              color={color}
              transparent
              opacity={0.45}
              blending={THREE.AdditiveBlending}
              depthWrite={false}
            />
          </mesh>
          <mesh ref={diamondRef} position={[0, 0.95, 0]}>
            <octahedronGeometry args={[0.13, 0]} />
            <meshStandardMaterial
              color={color}
              emissive={color}
              emissiveIntensity={2.1}
              toneMapped={false}
            />
          </mesh>
        </>
      )}

      {/* Clickable 1:1 CSS floating clue label (never use distanceFactor!) */}
      <Html position={[0, pinned ? 0.72 : 1.25, 0]} center zIndexRange={[15, 0]}>
        <button
          type="button"
          className={`clue-3d-tag ${pinned ? "pinned" : ""}`}
          style={{ borderColor: pinned ? "rgba(34, 197, 94, 0.75)" : color }}
          onClick={(e) => {
            e.stopPropagation();
            onPin(hotspot);
          }}
        >
          <span className="clue-3d-glyph" style={{ color: pinned ? "#4ade80" : color }}>
            {pinned ? "✓" : "◆"}
          </span>
          <span>{pinned ? hotspot.label : `CLUE: ${hotspot.label}`}</span>
        </button>
      </Html>
    </group>
  );
}
