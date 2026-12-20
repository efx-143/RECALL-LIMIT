import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface AtmosphericVoidProps {
  stress: number; // 0..1 as t nears mental limit
  timePct: number;
  timeDelta: number; // negative when rewinding
  themeTint?: "coral" | "teal_rose" | "crimson";
}

interface PillarDef {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  phase: number;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function AtmosphericVoid({ stress, timePct, timeDelta, themeTint = "coral" }: AtmosphericVoidProps) {
  const pillarsRef = useRef<THREE.Group>(null);
  const rainRef = useRef<THREE.Points>(null);

  const pillars = useMemo<PillarDef[]>(() => {
    const rand = seededRandom(4207);
    const out: PillarDef[] = [];
    for (let i = 0; i < 20; i++) {
      const angle = (i / 20) * Math.PI * 2 + (rand() - 0.5) * 0.25;
      const dist = 17 + rand() * 12;
      const w = 1.0 + rand() * 1.9;
      const d = 1.0 + rand() * 1.9;
      const h = 8 + rand() * 16;
      out.push({
        x: Math.cos(angle) * dist,
        y: -9 + rand() * 3.5,
        z: Math.sin(angle) * dist,
        w,
        h,
        d,
        rotY: Math.floor(rand() * 4) * (Math.PI / 4) + (rand() - 0.5) * 0.12,
        phase: rand() * Math.PI * 2,
      });
    }
    return out;
  }, []);

  const rainGeo = useMemo(() => {
    const rand = seededRandom(9917);
    const count = 200;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (rand() - 0.5) * 20;
      pos[i * 3 + 1] = rand() * 12 - 2;
      pos[i * 3 + 2] = (rand() - 0.5) * 18;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return geo;
  }, []);

  const baseColors = useMemo(() => {
    if (themeTint === "teal_rose") {
      return {
        fog: new THREE.Color("#424b63"),
        pillar: new THREE.Color("#2a334a"),
        top: new THREE.Color("#47354c"),
      };
    }
    if (themeTint === "crimson") {
      return {
        fog: new THREE.Color("#6e293d"),
        pillar: new THREE.Color("#3e192c"),
        top: new THREE.Color("#5e2337"),
      };
    }
    return {
      fog: new THREE.Color("#7a3048"),
      pillar: new THREE.Color("#432035"),
      top: new THREE.Color("#5d2b40"),
    };
  }, [themeTint]);

  const stressFog = useMemo(() => new THREE.Color("#9e1c30"), []);
  const liveFogColor = useMemo(() => new THREE.Color(), []);

  useFrame((state, dt) => {
    const elapsed = state.clock.elapsedTime;
    liveFogColor.copy(baseColors.fog).lerp(stressFog, stress * 0.72);
    if (state.scene.fog instanceof THREE.FogExp2) {
      state.scene.fog.color.copy(liveFogColor);
      state.scene.fog.density = 0.032 + stress * 0.014;
    }

    if (pillarsRef.current) {
      pillarsRef.current.children.forEach((child, idx) => {
        const p = pillars[idx];
        child.position.y = p.y + Math.sin(elapsed * 0.25 + p.phase) * 0.18;
      });
    }

    if (rainRef.current) {
      const attr = rainRef.current.geometry.getAttribute("position") as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      // Rain falls normally, pauses when still, and drifts UPWARD when rewinding!
      const dir = timeDelta < -0.02 ? 1 : timeDelta > 0.02 ? -1 : -0.35;
      const speed = (1.1 + Math.min(Math.abs(timeDelta) * 1.4, 3.8)) * dir;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i + 1] += speed * dt;
        if (arr[i + 1] < -2.4) arr[i + 1] = 10;
        if (arr[i + 1] > 10.2) arr[i + 1] = -2.2;
      }
      attr.needsUpdate = true;
    }
  });

  const fogHex = themeTint === "teal_rose" ? "#424b63" : themeTint === "crimson" ? "#6e293d" : "#7a3048";
  const particleColor = stress > 0.5 ? "#ff98a4" : timeDelta < -0.02 ? "#89f0ff" : "#ffd6cc";
  const _timeGlow = 0.35 + (timePct / 100) * 0.25;

  return (
    <group>
      <fogExp2 attach="fog" args={[fogHex, 0.032]} />

      {/* Distant drifting monolith silhouettes with stepped crowns & subtle distant window slits */}
      <group ref={pillarsRef}>
        {pillars.map((p, idx) => (
          <group key={idx} position={[p.x, p.y, p.z]} rotation={[0, p.rotY, 0]}>
            <mesh receiveShadow={false}>
              <boxGeometry args={[p.w, p.h, p.d]} />
              <meshStandardMaterial
                color={idx % 3 === 0 ? baseColors.top : baseColors.pillar}
                roughness={0.92}
                metalness={0.05}
              />
            </mesh>
            {/* Stepped architectural crown cap */}
            <mesh position={[0, p.h / 2 + 0.35, 0]}>
              <boxGeometry args={[p.w * 0.68, 0.7, p.d * 0.68]} />
              <meshStandardMaterial color={baseColors.pillar} roughness={0.94} />
            </mesh>
            {/* Subtle distant glowing spire window slits */}
            {idx % 2 === 0 && (
              <mesh position={[0, p.h * 0.28, p.d / 2 + 0.02]}>
                <planeGeometry args={[p.w * 0.35, 0.14]} />
                <meshBasicMaterial
                  color={idx % 4 === 0 ? "#fb923c" : "#67e8f9"}
                  transparent
                  opacity={0.32}
                />
              </mesh>
            )}
          </group>
        ))}
      </group>

      {/* Reversible atmospheric rain / ember motes */}
      <points ref={rainRef} geometry={rainGeo}>
        <pointsMaterial
          color={particleColor}
          size={0.11}
          sizeAttenuation
          transparent
          opacity={Math.min(0.88, _timeGlow + stress * 0.28)}
          depthWrite={false}
        />
      </points>
    </group>
  );
}
