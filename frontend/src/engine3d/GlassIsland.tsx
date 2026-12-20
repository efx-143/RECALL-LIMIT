import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { GlbAsset } from "./GlbAsset";

interface GlassIslandProps {
  width?: number;
  depth?: number;
  accentColor?: string;
  onFloorClick?: (x: number, z: number) => void;
}

/**
 * Multi-tiered floating chamfered dark-slate architectural island slab with
 * cantilevered entry bridge, utility plinth, drain grates, descending pylons,
 * seamless AI slate grid texture, crisp floor nodes, and 12 floating debris blocks.
 */
export function GlassIsland({
  width = 10.6,
  depth = 8.4,
  accentColor = "#22d3ee",
  onFloorClick,
}: GlassIslandProps) {
  const [floorTex, setFloorTex] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    const loader = new THREE.TextureLoader();
    let disposed = false;
    const tex = loader.load("/assets/generated/tex_slate_grid.webp", (loaded) => {
      if (disposed) {
        loaded.dispose();
        return;
      }
      loaded.wrapS = THREE.RepeatWrapping;
      loaded.wrapT = THREE.RepeatWrapping;
      loaded.repeat.set(3, 2.4);
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.anisotropy = 4;
      loaded.needsUpdate = true;
    });
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2.4);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    setFloorTex(tex);
    return () => {
      disposed = true;
      tex.dispose();
    };
  }, []);

  const debris = useMemo(
    () => [
      { pos: [-width / 2 - 0.9, -0.35, 1.5] as [number, number, number], s: [0.52, 0.36, 0.5] as [number, number, number], r: 0.14 },
      { pos: [-width / 2 - 0.55, -1.15, -1.9] as [number, number, number], s: [0.36, 0.34, 0.38] as [number, number, number], r: -0.2 },
      { pos: [-width / 2 - 1.55, -0.85, -0.2] as [number, number, number], s: [0.28, 0.24, 0.32] as [number, number, number], r: 0.42 },
      { pos: [width / 2 + 0.85, -0.5, -1.6] as [number, number, number], s: [0.52, 0.38, 0.44] as [number, number, number], r: 0.28 },
      { pos: [width / 2 + 0.65, -1.25, 1.9] as [number, number, number], s: [0.36, 0.32, 0.4] as [number, number, number], r: 0.1 },
      { pos: [width / 2 + 1.45, -0.95, 0.4] as [number, number, number], s: [0.26, 0.26, 0.3] as [number, number, number], r: -0.32 },
      { pos: [-1.8, -1.45, depth / 2 + 0.85] as [number, number, number], s: [0.46, 0.34, 0.42] as [number, number, number], r: -0.18 },
      { pos: [2.6, -1.6, depth / 2 + 0.7] as [number, number, number], s: [0.32, 0.3, 0.32] as [number, number, number], r: 0.35 },
      { pos: [0.4, -1.95, depth / 2 + 1.25] as [number, number, number], s: [0.24, 0.22, 0.26] as [number, number, number], r: 0.5 },
      { pos: [-2.4, -1.55, -depth / 2 - 0.8] as [number, number, number], s: [0.44, 0.32, 0.42] as [number, number, number], r: 0.12 },
      { pos: [2.2, -1.3, -depth / 2 - 0.9] as [number, number, number], s: [0.38, 0.28, 0.36] as [number, number, number], r: -0.26 },
      { pos: [0.0, -2.15, -depth / 2 - 0.65] as [number, number, number], s: [0.3, 0.26, 0.28] as [number, number, number], r: 0.18 },
    ],
    [width, depth]
  );

  const nodePositions = useMemo(() => {
    const pts: [number, number][] = [];
    for (let x = -4; x <= 4; x += 2) {
      for (let z = -3; z <= 3; z += 2) {
        pts.push([x, z]);
      }
    }
    return pts;
  }, []);

  return (
    <group>
      {/* Main walkable top slab — exact top surface at y = 0 for zero floating feet */}
      <mesh
        position={[0, -0.22, 0]}
        receiveShadow
        castShadow
        onClick={(e) => {
          if (onFloorClick) {
            e.stopPropagation();
            onFloorClick(e.point.x, e.point.z);
          }
        }}
      >
        <boxGeometry args={[width, 0.44, depth]} />
        <meshStandardMaterial
          key={floorTex ? "mapped" : "solid"}
          map={floorTex ?? undefined}
          color={floorTex ? "#8d9ab8" : "#252c3f"}
          roughness={0.88}
          metalness={0.08}
        />
      </mesh>

      {/* Mid chamfered under-slab */}
      <mesh position={[0, -0.68, 0]} receiveShadow>
        <boxGeometry args={[width - 0.55, 0.5, depth - 0.55]} />
        <meshStandardMaterial color="#192030" roughness={0.9} metalness={0.12} />
      </mesh>

      {/* Deep under-slab keel */}
      <mesh position={[0, -1.16, 0]}>
        <boxGeometry args={[width - 1.5, 0.48, depth - 1.5]} />
        <meshStandardMaterial color="#121624" roughness={0.94} metalness={0.08} />
      </mesh>

      {/* Descending structural support pylons fading into the fog void */}
      {[
        [-width / 2 + 1.4, -depth / 2 + 1.2],
        [width / 2 - 1.4, -depth / 2 + 1.2],
        [-width / 2 + 1.4, depth / 2 - 1.2],
        [width / 2 - 1.4, depth / 2 - 1.2],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, -3.4, pz]}>
          <boxGeometry args={[0.72, 4.4, 0.72]} />
          <meshStandardMaterial color="#111522" roughness={0.92} metalness={0.12} />
        </mesh>
      ))}

      {/* Cantilevered front-left entry catwalk/bridge */}
      <group position={[-width / 2 - 1.1, -0.18, 1.15]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[2.3, 0.36, 1.9]} />
          <meshStandardMaterial color="#232b3e" roughness={0.84} />
        </mesh>
        {/* Bridge safety curbs & subtle glowing edge strips */}
        <mesh position={[0, 0.21, -0.9]}>
          <boxGeometry args={[2.25, 0.08, 0.1]} />
          <meshStandardMaterial color="#111622" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.21, 0.9]}>
          <boxGeometry args={[2.25, 0.08, 0.1]} />
          <meshStandardMaterial color="#111622" roughness={0.65} />
        </mesh>
        <mesh position={[0, 0.18, 0.96]}>
          <boxGeometry args={[1.9, 0.03, 0.03]} />
          <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={1.2} toneMapped={false} />
        </mesh>
      </group>

      {/* Stepped right-edge utility plinth */}
      <group position={[width / 2 + 0.55, -0.26, -0.3]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[1.15, 0.48, 2.8]} />
          <meshStandardMaterial color="#1d2436" roughness={0.86} />
        </mesh>
        <mesh position={[0.1, 0.26, 0]}>
          <boxGeometry args={[0.85, 0.05, 2.2]} />
          <meshStandardMaterial color="#131826" roughness={0.82} />
        </mesh>
      </group>

      {/* Thin illuminated perimeter edge rails */}
      <mesh position={[0, -0.02, depth / 2 + 0.015]}>
        <boxGeometry args={[width - 0.3, 0.035, 0.035]} />
        <meshStandardMaterial color="#3b4761" roughness={0.5} metalness={0.3} />
      </mesh>
      <mesh position={[width / 2 + 0.015, -0.02, 0]}>
        <boxGeometry args={[0.035, 0.035, depth - 0.3]} />
        <meshStandardMaterial color="#3b4761" roughness={0.5} metalness={0.3} />
      </mesh>
      <mesh position={[0, -0.08, depth / 2 + 0.02]}>
        <boxGeometry args={[width * 0.48, 0.028, 0.028]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={1.0} toneMapped={false} />
      </mesh>

      {/* Industrial recessed floor drain grates */}
      {[-3.4, 3.1].map((gx, gi) => (
        <group key={gi} position={[gx, 0.005, 3.2]}>
          {Array.from({ length: 5 }).map((_, si) => (
            <mesh key={si} position={[-0.44 + si * 0.22, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.11, 0.42]} />
              <meshStandardMaterial color="#0e121c" roughness={0.95} />
            </mesh>
          ))}
        </group>
      ))}

      {/* Tiny crisp luminous white square floor-marker nodes */}
      {nodePositions.map(([x, z], idx) => (
        <mesh key={idx} position={[x, 0.004, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.11, 0.11]} />
          <meshBasicMaterial color="#e8eefc" transparent opacity={0.72} />
        </mesh>
      ))}

      {/* Under-slab conduits / pipes */}
      <mesh position={[-width / 2 + 1.2, -0.78, depth / 2 - 0.12]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.15, 0.15, 3.1, 12]} />
        <meshStandardMaterial color="#2c364d" roughness={0.72} metalness={0.3} />
      </mesh>
      <mesh position={[width / 2 - 1.4, -0.72, -depth / 2 + 0.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.12, 0.12, 2.6, 12]} />
        <meshStandardMaterial color={accentColor} emissive={accentColor} emissiveIntensity={0.6} roughness={0.45} />
      </mesh>

      {/* Detached hovering concrete debris cubes */}
      {debris.map((d, i) => (
        <mesh key={i} position={d.pos} rotation={[0, d.r, i % 2 === 0 ? 0.05 : -0.05]} castShadow receiveShadow>
          <boxGeometry args={d.s} />
          <meshStandardMaterial color={i % 3 === 0 ? "#242c42" : "#1a2133"} roughness={0.86} metalness={0.12} />
        </mesh>
      ))}
    </group>
  );
}

interface GlassWallProps {
  position: [number, number, number];
  rotationY?: number;
  width: number;
  height?: number;
  tint?: string;
  opacity?: number;
  neonColor?: string;
  neonSides?: Array<"left" | "right">;
  keypadColor?: string;
}

/**
 * Translucent smoked glass partition framed inside crisp matte obsidian beams
 * with auto-spaced vertical intermediate mullions, top coping lip, kickplate,
 * vertical neon strips, and optional glowing security keypad panel (Image 5 homage).
 */
export function GlassWall({
  position,
  rotationY = 0,
  width,
  height = 2.4,
  tint = "#8e4a49",
  opacity = 0.44,
  neonColor = "#d946ef",
  neonSides = [],
  keypadColor,
}: GlassWallProps) {
  const beamThickness = 0.088;
  const mullionCount = Math.max(0, Math.floor(width / 1.9) - 1);
  const mullions = Array.from({ length: mullionCount }, (_, i) => -width / 2 + ((i + 1) * width) / (mullionCount + 1));

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Glass pane */}
      <mesh position={[0, height / 2, 0]} renderOrder={1}>
        <planeGeometry args={[width - beamThickness, height - beamThickness]} />
        <meshPhysicalMaterial
          color={tint}
          emissive={tint}
          emissiveIntensity={0.28}
          transparent
          opacity={opacity}
          roughness={0.16}
          metalness={0.12}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Top coping beam & kickplate */}
      <mesh position={[0, height, 0]} castShadow>
        <boxGeometry args={[width + beamThickness, beamThickness * 1.15, beamThickness * 1.25]} />
        <meshStandardMaterial color="#111520" roughness={0.6} metalness={0.38} />
      </mesh>
      <mesh position={[0, 0.075, 0]}>
        <boxGeometry args={[width + beamThickness, 0.15, beamThickness * 1.15]} />
        <meshStandardMaterial color="#141926" roughness={0.72} metalness={0.3} />
      </mesh>
      {/* Left/right outer posts */}
      <mesh position={[-width / 2, height / 2, 0]} castShadow>
        <boxGeometry args={[beamThickness, height, beamThickness]} />
        <meshStandardMaterial color="#111520" roughness={0.65} metalness={0.35} />
      </mesh>
      <mesh position={[width / 2, height / 2, 0]} castShadow>
        <boxGeometry args={[beamThickness, height, beamThickness]} />
        <meshStandardMaterial color="#111520" roughness={0.65} metalness={0.35} />
      </mesh>

      {/* Auto-spaced vertical intermediate obsidian mullions */}
      {mullions.map((mx, i) => (
        <mesh key={i} position={[mx, height / 2, 0]} castShadow>
          <boxGeometry args={[0.052, height, 0.058]} />
          <meshStandardMaterial color="#121723" roughness={0.66} metalness={0.35} />
        </mesh>
      ))}

      {/* Vertical emissive neon accent strips */}
      {neonSides.includes("left") && (
        <mesh position={[-width / 2 + 0.055, height * 0.48, 0.05]}>
          <boxGeometry args={[0.048, height * 0.72, 0.048]} />
          <meshStandardMaterial color={neonColor} emissive={neonColor} emissiveIntensity={2.0} toneMapped={false} />
        </mesh>
      )}
      {neonSides.includes("right") && (
        <mesh position={[width / 2 - 0.055, height * 0.48, 0.05]}>
          <boxGeometry args={[0.048, height * 0.72, 0.048]} />
          <meshStandardMaterial color={neonColor} emissive={neonColor} emissiveIntensity={2.0} toneMapped={false} />
        </mesh>
      )}

      {/* Optional glowing security wall keypad panel (Image 5 homage) */}
      {keypadColor && (
        <group position={[width / 2 - 0.48, 1.25, 0.06]}>
          <mesh>
            <boxGeometry args={[0.3, 0.44, 0.05]} />
            <meshStandardMaterial color="#0f1420" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.09, 0.028]}>
            <planeGeometry args={[0.21, 0.16]} />
            <meshStandardMaterial color={keypadColor} emissive={keypadColor} emissiveIntensity={1.9} toneMapped={false} />
          </mesh>
          {[-0.06, 0, 0.06].map((kx, xi) =>
            [-0.06, -0.12].map((ky, yi) => (
              <mesh key={`${xi}-${yi}`} position={[kx, ky, 0.028]}>
                <planeGeometry args={[0.036, 0.036]} />
                <meshBasicMaterial color="#e2e8f0" />
              </mesh>
            ))
          )}
        </group>
      )}
    </group>
  );
}

interface LowPolyTreeProps {
  position: [number, number, number];
  scale?: number;
  foliageColor?: string;
  secondaryColor?: string;
}

/**
 * Upgraded double-rimmed glowing cyan planter pit with inner dark cubes,
 * forked trunk, and 8 layered coral-orange-to-deep-plum foliage clusters (Image 1 homage).
 */
export function LowPolyTree({
  position,
  scale = 1,
  foliageColor = "#e46b5e",
  secondaryColor = "#8d345c",
}: LowPolyTreeProps) {
  const fallback = (
    <group>
      {/* Outer stepped planter */}
      <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.38, 0.22, 1.38]} />
        <meshStandardMaterial color="#181e2c" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.228, 0]}>
        <boxGeometry args={[0.92, 0.14, 0.92]} />
        <meshStandardMaterial color="#131824" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.88, 0]} castShadow>
        <cylinderGeometry args={[0.085, 0.15, 1.32, 7]} />
        <meshStandardMaterial color="#2a1f32" roughness={0.9} />
      </mesh>
      {[
        { p: [0, 2.02, 0] as [number, number, number], r: 0.62, c: foliageColor },
        { p: [-0.46, 1.78, 0.22] as [number, number, number], r: 0.44, c: secondaryColor },
        { p: [0.48, 1.82, -0.2] as [number, number, number], r: 0.42, c: "#f58d6c" },
      ].map((f, idx) => (
        <mesh key={idx} position={f.p} castShadow>
          <icosahedronGeometry args={[f.r, 0]} />
          <meshStandardMaterial color={f.c} roughness={0.82} flatShading />
        </mesh>
      ))}
    </group>
  );

  return (
    <group position={position} scale={scale}>
      {/* Luminous cyan base accent ring on the floor */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 4]}>
        <ringGeometry args={[0.62, 0.7, 4]} />
        <meshBasicMaterial color="#22d3ee" transparent opacity={0.85} />
      </mesh>
      <GlbAsset modelKey="styled_tree_planter" groundToZero fallback={fallback} />
    </group>
  );
}

/**
 * Reusable slanted glowing diagnostic terminal console / ticket vending kiosk.
 */
export function GlowingTerminal({
  position,
  rotationY = 0,
  screenColor = "#22d3ee",
  scale = 1,
  modelKey = "terminal_kiosk",
}: {
  position: [number, number, number];
  rotationY?: number;
  screenColor?: string;
  scale?: number;
  modelKey?: "terminal_kiosk" | "ticket_kiosk";
}) {
  const fallback = (
    <group>
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.05, 1.0, 0.72]} />
        <meshStandardMaterial color="#181f2e" roughness={0.78} />
      </mesh>
      <mesh position={[0, 1.24, -0.06]} rotation={[-0.22, 0, 0]} castShadow>
        <boxGeometry args={[0.98, 0.62, 0.5]} />
        <meshStandardMaterial color="#121826" roughness={0.68} />
      </mesh>
      <mesh position={[0, 1.24, 0.195]} rotation={[-0.22, 0, 0]}>
        <planeGeometry args={[0.82, 0.44]} />
        <meshStandardMaterial color="#0b1b29" emissive={screenColor} emissiveIntensity={0.45} />
      </mesh>
      <mesh position={[0, 0.94, 0.34]} rotation={[0.32, 0, 0]}>
        <boxGeometry args={[0.78, 0.08, 0.26]} />
        <meshStandardMaterial color="#252f45" roughness={0.7} />
      </mesh>
    </group>
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      <GlbAsset modelKey={modelKey} groundToZero fallback={fallback} />
    </group>
  );
}

/**
 * Reusable stacked low-poly cargo / tech crates.
 */
export function StackedCrates({
  position,
  rotationY = 0,
  trimColor = "#fb923c",
}: {
  position: [number, number, number];
  rotationY?: number;
  trimColor?: string;
}) {
  const fallback = (
    <group>
      <mesh position={[0, 0.28, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.64, 0.56, 0.64]} />
        <meshStandardMaterial color="#232a3d" roughness={0.82} />
      </mesh>
      <mesh position={[0, 0.57, 0]}>
        <boxGeometry args={[0.56, 0.03, 0.56]} />
        <meshStandardMaterial color={trimColor} emissive={trimColor} emissiveIntensity={0.65} toneMapped={false} />
      </mesh>
      <mesh position={[0.04, 0.78, -0.02]} rotation={[0, 0.24, 0]} castShadow>
        <boxGeometry args={[0.46, 0.42, 0.46]} />
        <meshStandardMaterial color="#1d2436" roughness={0.84} />
      </mesh>
      <mesh position={[0.56, 0.2, 0.24]} rotation={[0, -0.18, 0]} castShadow>
        <boxGeometry args={[0.42, 0.4, 0.42]} />
        <meshStandardMaterial color="#262e42" roughness={0.82} />
      </mesh>
    </group>
  );

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <GlbAsset modelKey="cargo_crates" groundToZero fallback={fallback} />
    </group>
  );
}
