import { Line } from "@react-three/drei";
import type { ActorTrack } from "../types/case";
import { getPathPoints } from "./navigation";

interface ActorPathRibbonProps {
  track: ActorTrack;
  highlighted: boolean;
}

/**
 * Sleek Timelie-inspired luminous floor navigation line showing each character's
 * collision-free A* path around furniture & through doorways, with tiny diamond turn nodes.
 */
export function ActorPathRibbon({ track, highlighted }: ActorPathRibbonProps) {
  const pts = getPathPoints(track);
  if (pts.length < 2) return null;

  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    totalLen += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2]);
  }
  if (totalLen < 0.35) return null;

  const color = highlighted ? "#e0f2fe" : track.accent_color;
  const opacity = highlighted ? 0.78 : 0.36;

  return (
    <group>
      <Line
        points={pts}
        color={color}
        lineWidth={highlighted ? 2.4 : 1.3}
        transparent
        opacity={opacity}
        dashed={!highlighted}
        dashSize={0.22}
        gapSize={0.14}
      />
      {/* Tiny crisp glowing diamond waypoint markers at start, turns, and destination */}
      {pts.map(([x, , z], idx) => (
        <mesh
          key={idx}
          position={[x, 0.019, z]}
          rotation={[-Math.PI / 2, 0, Math.PI / 4]}
        >
          <planeGeometry args={[idx === 0 || idx === pts.length - 1 ? 0.14 : 0.085, idx === 0 || idx === pts.length - 1 ? 0.14 : 0.085]} />
          <meshBasicMaterial
            color={idx === pts.length - 1 ? track.accent_color : color}
            transparent
            opacity={highlighted ? 0.9 : 0.55}
            depthWrite={false}
          />
        </mesh>
      ))}
    </group>
  );
}
