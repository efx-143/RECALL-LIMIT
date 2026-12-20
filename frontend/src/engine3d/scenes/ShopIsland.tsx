import { GlassIsland } from "../GlassIsland";
import { GlbSceneIsland } from "../GlbAsset";
import { VolumetricCone } from "../VolumetricCone";

/**
 * Scene A — The Corner Watch Shop floating isometric diorama (scene_a_watch_shop.glb).
 */
export function ShopIsland({ onFloorClick }: { onFloorClick?: (x: number, z: number) => void }) {
  return (
    <group>
      <GlbSceneIsland
        modelKey="scene_a_watch_shop"
        onFloorClick={onFloorClick}
        fallback={<GlassIsland width={10.6} depth={8.4} accentColor="#d946ef" onFloorClick={onFloorClick} />}
      />

      {/* Volumetric light cones */}
      <VolumetricCone position={[-3.2, 0, 1.15]} rotationY={Math.PI / 2 - 0.1} length={3.8} spread={2.2} color="#22d3ee" opacity={0.34} />
      <VolumetricCone position={[0.0, 0, -2.6]} rotationY={0.12} length={3.1} spread={2.2} color="#fb923c" opacity={0.22} />
      <VolumetricCone position={[-4.3, 0, 2.15]} rotationY={Math.PI / 2 - 0.4} length={2.8} spread={1.8} color="#fb923c" opacity={0.22} />
    </group>
  );
}
