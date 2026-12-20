import { GlassIsland } from "../GlassIsland";
import { GlbSceneIsland } from "../GlbAsset";
import { VolumetricCone } from "../VolumetricCone";

/**
 * Scene C — The Glass Penthouse Study floating isometric diorama (scene_c_glass_study.glb).
 */
export function StudyIsland({ onFloorClick }: { onFloorClick?: (x: number, z: number) => void }) {
  return (
    <group>
      <GlbSceneIsland
        modelKey="scene_c_glass_study"
        onFloorClick={onFloorClick}
        fallback={<GlassIsland width={10.8} depth={8.4} accentColor="#ef4444" onFloorClick={onFloorClick} />}
      />

      {/* Volumetric lighting */}
      <VolumetricCone position={[-0.95, 0, -0.3]} rotationY={0.4} length={3.2} spread={2.1} color="#22d3ee" opacity={0.34} />
      <VolumetricCone position={[2.2, 0, -1.8]} rotationY={-0.35} length={3.0} spread={2.0} color="#ef4444" opacity={0.2} />
      <VolumetricCone position={[-3.15, 0, 1.65]} rotationY={Math.PI / 4} length={2.6} spread={2.0} color="#fb923c" opacity={0.18} />
    </group>
  );
}
