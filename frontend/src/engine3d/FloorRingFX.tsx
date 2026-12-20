import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface FloorRingFXProps {
  center?: [number, number];
  stress: number;
  limitHitPulse: number;
}

/**
 * Sleek, thin crimson floor alert rings pulsing calmly around the scene center
 * as the player nears or reaches the Mental Limit.
 */
export function FloorRingFX({ center = [0, 0], stress, limitHitPulse }: FloorRingFXProps) {
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const speed = 0.55 + stress * 0.45;
    if (ring1Ref.current) {
      const p1 = (t * speed) % 1;
      const scale1 = 0.85 + p1 * 1.75;
      ring1Ref.current.scale.set(scale1, scale1, 1);
      const mat = ring1Ref.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - p1) * Math.min(0.38, stress * 0.3 + limitHitPulse * 0.22);
    }
    if (ring2Ref.current) {
      const p2 = (t * speed + 0.5) % 1;
      const scale2 = 0.85 + p2 * 1.75;
      ring2Ref.current.scale.set(scale2, scale2, 1);
      const mat = ring2Ref.current.material as THREE.MeshBasicMaterial;
      mat.opacity = (1 - p2) * Math.min(0.28, stress * 0.22 + limitHitPulse * 0.16);
    }
  });

  if (stress <= 0.05 && limitHitPulse <= 0.05) return null;

  return (
    <group position={[center[0], 0.018, center[1]]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh ref={ring1Ref}>
        <ringGeometry args={[0.965, 1.0, 48]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      <mesh ref={ring2Ref}>
        <ringGeometry args={[0.965, 0.995, 48]} />
        <meshBasicMaterial color="#ff98a4" transparent opacity={0.2} depthWrite={false} />
      </mesh>
    </group>
  );
}
