import { Suspense, useMemo, type ReactNode } from "react";
import { useGLTF } from "@react-three/drei";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { useModelPath } from "./modelManifest";

interface GlbModelProps {
  url: string;
  groundToZero?: boolean;
}

function GlbModel({ url, groundToZero = false }: GlbModelProps) {
  const { scene } = useGLTF(url);
  const clone = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });
    if (groundToZero) {
      const box = new THREE.Box3().setFromObject(c);
      if (isFinite(box.min.y)) {
        c.position.y -= box.min.y;
      }
    }
    return c;
  }, [scene, groundToZero]);

  return <primitive object={clone} />;
}

export interface GlbAssetProps {
  modelKey: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  groundToZero?: boolean;
  fallback?: ReactNode;
}

/**
 * Reusable GLB loader keyed by manifest.json entry with shadow setup, optional grounding,
 * and automatic Suspense fallback to procedural geometry until loaded.
 */
export function GlbAsset({
  modelKey,
  position,
  rotation,
  scale,
  groundToZero = false,
  fallback = null,
}: GlbAssetProps) {
  const url = useModelPath(modelKey);
  if (!url) return <>{fallback}</>;
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <Suspense fallback={fallback}>
        <GlbModel url={url} groundToZero={groundToZero} />
      </Suspense>
    </group>
  );
}

const WALKABLE_FLOOR_NAMES = new Set([
  "WalkableFloor",
  "Interior_FloorInlay",
  "Study_Rug",
  "Platform_SafetyStripe",
  "Entry_Catwalk",
]);

function configureIslandMaterial(mat: THREE.Material, mesh: THREE.Mesh) {
  const cloned = mat.clone();
  const std = cloned as THREE.MeshStandardMaterial;

  if (std.transparent) {
    std.depthWrite = false;
    std.side = THREE.DoubleSide;
    mesh.renderOrder = 1;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    // Allow floor click-to-walk raycasts to pass straight through smoked glass walls
    mesh.raycast = () => null;
  } else {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }

  if (std.emissive) {
    const eSum = std.emissive.r + std.emissive.g + std.emissive.b;
    if (eSum > 0.05) {
      std.emissiveIntensity = Math.max(std.emissiveIntensity ?? 1, 1.85);
      std.toneMapped = false;
    }
  }

  return cloned;
}

function GlbSceneIslandModel({
  url,
  onFloorClick,
}: {
  url: string;
  onFloorClick?: (x: number, z: number) => void;
}) {
  const { scene } = useGLTF(url);
  const clone = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => configureIslandMaterial(m, mesh));
        } else if (mesh.material) {
          mesh.material = configureIslandMaterial(mesh.material, mesh);
        }
      }
    });
    return c;
  }, [scene]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!onFloorClick) return;
    const hitName = e.object?.name ?? "";
    const parentName = e.object?.parent?.name ?? "";
    const isNamedFloor = WALKABLE_FLOOR_NAMES.has(hitName) || WALKABLE_FLOOR_NAMES.has(parentName);
    const isHorizontalAtZero = Math.abs(e.point.y) <= 0.05 && (e.face?.normal?.y ?? 0) > 0.8;
    if (isNamedFloor || isHorizontalAtZero) {
      e.stopPropagation();
      onFloorClick(e.point.x, e.point.z);
    }
  };

  return <primitive object={clone} onClick={handleClick} />;
}

export interface GlbSceneIslandProps {
  modelKey: string;
  onFloorClick?: (x: number, z: number) => void;
  fallback?: ReactNode;
}

/**
 * Full floating isometric diorama GLB loader preserving y = 0.0 walkable floor alignment
 * (no groundToZero shift — under-keels/pylons sit below y = 0).
 */
export function GlbSceneIsland({ modelKey, onFloorClick, fallback = null }: GlbSceneIslandProps) {
  const url = useModelPath(modelKey);
  if (!url) return <>{fallback}</>;
  return (
    <Suspense fallback={fallback}>
      <GlbSceneIslandModel url={url} onFloorClick={onFloorClick} />
    </Suspense>
  );
}
