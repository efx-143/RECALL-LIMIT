import { GlassIsland } from "../GlassIsland";
import { GlbSceneIsland } from "../GlbAsset";
import { VolumetricCone } from "../VolumetricCone";

/**
 * Scene B — The Elevated Station Alley floating isometric diorama (scene_b_station_alley.glb).
 */
export function AlleyIsland({ onFloorClick }: { onFloorClick?: (x: number, z: number) => void }) {
  return (
    <group>
      <GlbSceneIsland
        modelKey="scene_b_station_alley"
        onFloorClick={onFloorClick}
        fallback={<GlassIsland width={10.8} depth={8.0} accentColor="#22d3ee" onFloorClick={onFloorClick} />}
      />

      {/* Volumetric light pools */}
      <VolumetricCone position={[-3.1, 0, 1.35]} rotationY={Math.PI / 2 - 0.18} length={4.2} spread={2.6} color="#fb923c" opacity={0.28} />
      <VolumetricCone position={[-0.9, 0, -2.1]} rotationY={0.05} length={3.2} spread={2.0} color="#22d3ee" opacity={0.34} />
      <VolumetricCone position={[3.3, 0, -2.5]} rotationY={-Math.PI / 2 + 0.3} length={2.8} spread={1.9} color="#fb923c" opacity={0.2} />
    </group>
  );
}
