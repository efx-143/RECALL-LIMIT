import { useMemo } from "react";
import * as THREE from "three";

interface VolumetricConeProps {
  position: [number, number, number];
  rotationY?: number;
  length?: number;
  spread?: number;
  color?: string;
  opacity?: number;
}

/**
 * Crisp additive gradient light wedge projecting across the matte slate floor
 * from doorways, streetlamps, and banker's lamps (Timelie signature).
 */
export function VolumetricCone({
  position,
  rotationY = 0,
  length = 3.2,
  spread = 1.9,
  color = "#22d3ee",
  opacity = 0.28,
}: VolumetricConeProps) {
  const { geometry, material } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const vertices = new Float32Array([
      0, 0, 0,
      -spread / 2, 0, length,
      spread / 2, 0, length,
    ]);
    const uvs = new Float32Array([0.5, 0.0, 0.0, 1.0, 1.0, 1.0]);
    geo.setAttribute("position", new THREE.BufferAttribute(vertices, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uOpacity: { value: opacity },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float fade = pow(1.0 - vUv.y, 1.65);
          float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          gl_FragColor = vec4(uColor, fade * edge * uOpacity);
        }
      `,
    });
    return { geometry: geo, material: mat };
  }, [length, spread, color, opacity]);

  return (
    <mesh
      position={[position[0], 0.014, position[2]]}
      rotation={[0, rotationY, 0]}
      geometry={geometry}
      material={material}
      renderOrder={2}
    />
  );
}
