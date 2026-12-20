import { Component, type ErrorInfo, type PointerEvent as ReactPointerEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Line, OrthographicCamera, PerspectiveCamera } from "@react-three/drei";
import { Bloom, ChromaticAberration, EffectComposer, Vignette } from "@react-three/postprocessing";
import { MathUtils, PerspectiveCamera as ThreePerspectiveCamera, Vector2 } from "three";
import type { ClientScene, ForceFlashItem, Hotspot } from "../types/case";
import { ActorPathRibbon } from "./ActorPathRibbon";
import { AtmosphericVoid } from "./AtmosphericVoid";
import { FloorRingFX } from "./FloorRingFX";
import { sampleActorAtTime } from "./interpolation";
import { HotspotPad, KineticClueProp } from "./KineticClueProp";
import { buildRoutedTrack, findWalkablePath, snapToWalkable } from "./navigation";
import { AlleyIsland } from "./scenes/AlleyIsland";
import { ShopIsland } from "./scenes/ShopIsland";
import { StudyIsland } from "./scenes/StudyIsland";
import { ActorFigure, type ActorPoseOverride, StylizedActor } from "./StylizedActor";

interface CameraRigProps {
  enabled: boolean;
  titleMode: boolean;
  truthReplayActive: boolean;
  flashActive: boolean;
}

function IsometricCameraRig({
  enabled,
  titleMode,
  truthReplayActive,
  flashActive,
}: CameraRigProps) {
  const { camera, size } = useThree();
  const baseZoom = useMemo(() => {
    const aspect = size.width / Math.max(size.height, 1);
    const isMobile = size.width < 640;
    if (isMobile) return Math.max(32, Math.min(46, size.width / 9.8));
    return Math.max(52, Math.min(82, Math.min(size.width / 16.0, size.height / 10.6) * (aspect > 1.7 ? 1.04 : 1.0)));
  }, [size.width, size.height]);

  useFrame((state) => {
    if (!enabled) return;
    const t = state.clock.elapsedTime;
    const radius = 15.5;
    let azimuth = Math.PI / 4; // Classic 45° isometric angle
    if (titleMode) {
      azimuth += Math.sin(t * 0.14) * 0.24;
    } else if (truthReplayActive) {
      azimuth += Math.sin(t * 0.22) * 0.34;
    } else {
      azimuth += Math.sin(t * 0.1) * 0.03;
    }

    camera.position.set(
      Math.cos(azimuth) * radius,
      11.6 + Math.sin(t * 0.18) * (titleMode ? 0.35 : 0.05),
      Math.sin(azimuth) * radius
    );
    camera.lookAt(0, 0.35, -0.35);

    const targetZoom = baseZoom * (flashActive ? 1.12 : titleMode ? 0.82 : 1.0);
    if ("zoom" in camera) {
      camera.zoom += (targetZoom - camera.zoom) * 0.08;
      camera.updateProjectionMatrix();
    }
  });

  return null;
}

interface PovLookOffset {
  yaw: number;
  pitch: number;
}

interface PovCameraRigProps {
  enabled: boolean;
  sceneKey: string;
  detective: ActorPoseOverride | null;
  lookOffsetRef: React.MutableRefObject<PovLookOffset>;
  flashActive: boolean;
  reducedMotion: boolean;
}

function shortestAngleDelta(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function PovCameraRig({
  enabled,
  sceneKey,
  detective,
  lookOffsetRef,
  flashActive,
  reducedMotion,
}: PovCameraRigProps) {
  const { camera } = useThree();
  const initializedRef = useRef(false);
  const lastSceneKeyRef = useRef(sceneKey);
  const smoothPosRef = useRef({ x: 0, y: 1.64, z: 2 });
  const smoothYawRef = useRef(0);
  const smoothPitchRef = useRef(-0.1);

  useEffect(() => {
    if (!enabled || lastSceneKeyRef.current !== sceneKey) {
      initializedRef.current = false;
      lastSceneKeyRef.current = sceneKey;
    }
  }, [enabled, sceneKey]);

  useFrame((state, dt) => {
    if (!enabled || !detective) return;
    const t = state.clock.elapsedTime;
    const step = 1 - Math.exp(-Math.min(dt, 0.05) * 9.5);

    const bob = reducedMotion
      ? 0
      : detective.moving
      ? Math.abs(Math.sin(detective.stridePhase)) * 0.042
      : Math.sin(t * 1.9) * 0.01;
    const targetX = detective.x;
    const targetY = 1.64 + bob;
    const targetZ = detective.z;
    const targetYaw = detective.yawRad + lookOffsetRef.current.yaw;
    const targetPitch = MathUtils.clamp(-0.1 + lookOffsetRef.current.pitch, -0.58, 0.45);

    if (!initializedRef.current) {
      smoothPosRef.current = { x: targetX, y: targetY, z: targetZ };
      smoothYawRef.current = targetYaw;
      smoothPitchRef.current = targetPitch;
      initializedRef.current = true;
    } else {
      smoothPosRef.current.x += (targetX - smoothPosRef.current.x) * step;
      smoothPosRef.current.y += (targetY - smoothPosRef.current.y) * step;
      smoothPosRef.current.z += (targetZ - smoothPosRef.current.z) * step;
      smoothYawRef.current += shortestAngleDelta(smoothYawRef.current, targetYaw) * step;
      smoothPitchRef.current += (targetPitch - smoothPitchRef.current) * step;
    }

    const { x, y, z } = smoothPosRef.current;
    const cosP = Math.cos(smoothPitchRef.current);
    const dirX = Math.sin(smoothYawRef.current) * cosP;
    const dirY = Math.sin(smoothPitchRef.current);
    const dirZ = Math.cos(smoothYawRef.current) * cosP;

    camera.position.set(x, y, z);
    camera.lookAt(x + dirX * 4, y + dirY * 4, z + dirZ * 4);

    if (camera instanceof ThreePerspectiveCamera) {
      const targetFov = flashActive ? 54 : 62;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov += (targetFov - camera.fov) * 0.14;
        camera.updateProjectionMatrix();
      }
    }
  });

  return null;
}

class WebGLErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(_err: Error, _info: ErrorInfo) {
    // fallback handled cleanly in render
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="webgl-fallback">
          <img src="/assets/generated/card_scene_a_shop.webp" alt="RECALL LIMIT diorama preview" />
          <p>WebGL preview unavailable on this device. Scene evidence & timeline controls remain active.</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export interface SceneCanvasProps {
  scene: ClientScene | null;
  titleMode: boolean;
  povMode: boolean;
  timePct: number;
  timeDelta: number;
  stress: number;
  limitHitPulse: number;
  activeFlash: ForceFlashItem | null;
  pinnedHotspotIds: Set<string>;
  selectedActorId: string | null;
  truthReplayActive: boolean;
  onSelectActor?: (actorId: string) => void;
  onPinHotspot?: (hotspot: Hotspot) => void;
}

interface WalkState {
  path: Array<[number, number]>;
  segIdx: number;
  x: number;
  z: number;
  yawRad: number;
  stridePhase: number;
  moving: boolean;
}

function DetectiveWalkController({
  walkStateRef,
  onPoseUpdate,
}: {
  walkStateRef: React.MutableRefObject<WalkState | null>;
  onPoseUpdate: (pose: ActorPoseOverride | null) => void;
}) {
  useFrame((_state, dt) => {
    const ws = walkStateRef.current;
    if (!ws || !ws.moving) return;
    const stepDt = Math.min(0.05, dt);
    const speed = 2.6;
    const target = ws.path[ws.segIdx];
    if (!target) {
      ws.moving = false;
      onPoseUpdate({
        x: ws.x,
        z: ws.z,
        yawRad: ws.yawRad,
        stridePhase: ws.stridePhase,
        moving: false,
      });
      return;
    }
    const dx = target[0] - ws.x;
    const dz = target[1] - ws.z;
    const dist = Math.hypot(dx, dz);
    const move = speed * stepDt;
    if (dist <= move) {
      ws.x = target[0];
      ws.z = target[1];
      ws.segIdx++;
      if (ws.segIdx >= ws.path.length) {
        ws.moving = false;
      }
    } else {
      ws.x += (dx / dist) * move;
      ws.z += (dz / dist) * move;
      ws.yawRad = Math.atan2(dx, dz);
      ws.stridePhase += move * 4.8;
    }
    onPoseUpdate({
      x: ws.x,
      z: ws.z,
      yawRad: ws.yawRad,
      stridePhase: ws.stridePhase,
      moving: ws.moving,
    });
  });
  return null;
}

export function SceneCanvas({
  scene,
  titleMode,
  povMode,
  timePct,
  timeDelta,
  stress,
  limitHitPulse,
  activeFlash,
  pinnedHotspotIds,
  selectedActorId,
  truthReplayActive,
  onSelectActor,
  onPinHotspot,
}: SceneCanvasProps) {
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isDraggingLook, setIsDraggingLook] = useState(false);
  const povLookRef = useRef<PovLookOffset>({ yaw: 0, pitch: 0 });
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0, dist: 0 });

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const islandTheme = scene?.island_theme ?? "watch_shop";
  const themeTint =
    islandTheme === "station_alley" ? "teal_rose" : islandTheme === "glass_study" ? "crimson" : "coral";

  // Route every character around furniture & glass walls via deterministic A* grid pathfinding
  const routedActors = useMemo(
    () => (scene ? scene.actors.map((a, idx) => buildRoutedTrack(a, scene.island_theme, idx)) : []),
    [scene]
  );

  // Live Click-to-Walk Detective state (completely unaffected by time reversal / scrubbing!)
  const walkStateRef = useRef<WalkState | null>(null);
  const [detectiveOverride, setDetectiveOverride] = useState<ActorPoseOverride | null>(null);
  const [walkPathPts, setWalkPathPts] = useState<Array<[number, number, number]>>([]);

  useEffect(() => {
    walkStateRef.current = null;
    setDetectiveOverride(null);
    setWalkPathPts([]);
    povLookRef.current = { yaw: 0, pitch: 0 };
  }, [scene?.id]);

  useEffect(() => {
    if (povMode) {
      povLookRef.current = { yaw: 0, pitch: 0 };
    }
    dragRef.current.active = false;
    setIsDraggingLook(false);
  }, [povMode]);

  // Clear the cyan destination trail once the detective finishes walking
  useEffect(() => {
    if (detectiveOverride && !detectiveOverride.moving && walkPathPts.length > 0) {
      setWalkPathPts([]);
    }
  }, [detectiveOverride, walkPathPts.length]);

  // Compute the detective's final standing position & face toward the scene focal point
  const detectiveTrack = useMemo(
    () => routedActors.find((a) => a.role === "detective") ?? null,
    [routedActors]
  );

  const effectiveDetectiveOverride = useMemo<ActorPoseOverride | null>(() => {
    if (!detectiveTrack) return null;
    // While actively click-walking, follow the live walk controller
    if (detectiveOverride?.moving) return detectiveOverride;

    const anchor = detectiveOverride ?? {
      x: detectiveTrack.keyframes[detectiveTrack.keyframes.length - 1]?.x ?? -2.4,
      z: detectiveTrack.keyframes[detectiveTrack.keyframes.length - 1]?.z ?? 1.8,
      yawRad: 0,
      stridePhase: 0,
      moving: false,
    };

    // Aim detective toward the scene's focal action (weighted between victim & moving suspect)
    const others = routedActors.filter((a) => a.role !== "detective");
    let fx = 0;
    let fz = -0.3;
    if (others.length > 0) {
      let wx = 0;
      let wz = 0;
      let totalW = 0;
      for (const actor of others) {
        const s = sampleActorAtTime(actor, timePct);
        const w = actor.role === "victim" ? 1.0 : 1.35;
        wx += s.x * w;
        wz += s.z * w;
        totalW += w;
      }
      fx = wx / totalW;
      fz = wz / totalW;
    }

    const dx = fx - anchor.x;
    const dz = fz - anchor.z;
    const lookYawRad = Math.hypot(dx, dz) > 0.15 ? Math.atan2(dx, dz) : anchor.yawRad;

    return {
      x: anchor.x,
      z: anchor.z,
      yawRad: lookYawRad,
      stridePhase: 0,
      moving: false,
    };
  }, [detectiveTrack, detectiveOverride, routedActors, timePct]);

  const handleFloorClick = useCallback(
    (clickX: number, clickZ: number) => {
      if (!scene || titleMode || !detectiveTrack) return;
      if (povMode && dragRef.current.dist > 8) return;
      const startPos: [number, number] = effectiveDetectiveOverride
        ? [effectiveDetectiveOverride.x, effectiveDetectiveOverride.z]
        : [
            detectiveTrack.keyframes[detectiveTrack.keyframes.length - 1]?.x ?? -2.4,
            detectiveTrack.keyframes[detectiveTrack.keyframes.length - 1]?.z ?? 1.8,
          ];
      const goal = snapToWalkable(islandTheme, clickX, clickZ, 0);
      const path = findWalkablePath(islandTheme, startPos, goal);
      if (path.length < 2) return;
      if (povMode) {
        povLookRef.current.yaw = 0;
      }
      const initYaw = effectiveDetectiveOverride?.yawRad ?? 0;
      walkStateRef.current = {
        path,
        segIdx: 1,
        x: startPos[0],
        z: startPos[1],
        yawRad: initYaw,
        stridePhase: detectiveOverride?.stridePhase ?? 0,
        moving: true,
      };
      setWalkPathPts(path.map(([x, z]) => [x, 0.028, z]));
      setDetectiveOverride({
        x: startPos[0],
        z: startPos[1],
        yawRad: initYaw,
        stridePhase: detectiveOverride?.stridePhase ?? 0,
        moving: true,
      });
    },
    [scene, titleMode, povMode, detectiveTrack, effectiveDetectiveOverride, detectiveOverride, islandTheme]
  );

  const handleHostPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!povMode || e.button !== 0) return;
      if ((e.target as HTMLElement).tagName !== "CANVAS") return;
      dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY, dist: 0 };
      setIsDraggingLook(true);
    },
    [povMode]
  );

  const handleHostPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!povMode || !dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      dragRef.current.dist += Math.hypot(dx, dy);
      povLookRef.current.yaw = MathUtils.clamp(povLookRef.current.yaw - dx * 0.0055, -1.55, 1.55);
      povLookRef.current.pitch = MathUtils.clamp(povLookRef.current.pitch - dy * 0.0045, -0.5, 0.45);
    },
    [povMode]
  );

  const handleHostPointerUp = useCallback(() => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDraggingLook(false);
  }, []);

  const chromaOffset = useMemo(
    () =>
      new Vector2(
        reducedMotion ? 0 : stress * 0.002 + (activeFlash ? 0.0045 : 0),
        reducedMotion ? 0 : stress * 0.001 + (activeFlash ? 0.0025 : 0)
      ),
    [stress, activeFlash, reducedMotion]
  );

  // Subtle coral-rose -> plum -> deep indigo sky void background via CSS + 3D fog
  const bgGradient = useMemo(() => {
    const crimsonBoost = Math.min(1, stress * 0.9 + (activeFlash ? 0.35 : 0));
    if (themeTint === "teal_rose") {
      return crimsonBoost > 0.3
        ? "radial-gradient(ellipse at 52% 24%, #b44354 0%, #5b2c47 50%, #161829 100%)"
        : "radial-gradient(ellipse at 52% 22%, #a86475 0%, #3d4862 52%, #14192b 100%)";
    }
    if (themeTint === "crimson") {
      return crimsonBoost > 0.3
        ? "radial-gradient(ellipse at 50% 24%, #c9384a 0%, #641e39 50%, #140f20 100%)"
        : "radial-gradient(ellipse at 50% 22%, #c95860 0%, #6d2c44 50%, #1a1529 100%)";
    }
    return crimsonBoost > 0.3
      ? "radial-gradient(ellipse at 50% 22%, #c63d4f 0%, #6b223b 52%, #171324 100%)"
      : "radial-gradient(ellipse at 50% 22%, #c95e63 0%, #7a3048 52%, #1e1b2e 100%)";
  }, [themeTint, stress, activeFlash]);

  return (
    <div
      className={`canvas-host ${povMode ? "pov-active" : ""} ${isDraggingLook ? "dragging" : ""}`}
      style={{ background: bgGradient }}
      onPointerDown={handleHostPointerDown}
      onPointerMove={handleHostPointerMove}
      onPointerUp={handleHostPointerUp}
      onPointerCancel={handleHostPointerUp}
      onPointerLeave={handleHostPointerUp}
    >
      {/* Soft AI-generated atmospheric void plate blended delicately behind WebGL */}
      <img
        src="/assets/generated/backdrop_void.webp"
        alt=""
        aria-hidden="true"
        className="void-backdrop-plate"
        style={{ opacity: 0.28 + stress * 0.14 }}
      />
      <WebGLErrorBoundary>
        <Canvas
          shadows
          dpr={[1, 1.75]}
          gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        >
          <OrthographicCamera
            makeDefault={!povMode}
            position={[12, 11.6, 12]}
            zoom={56}
            near={0.1}
            far={120}
          />
          <PerspectiveCamera
            makeDefault={povMode}
            fov={62}
            near={0.12}
            far={120}
            position={[0, 1.64, 2]}
          />

          <IsometricCameraRig
            enabled={!povMode}
            titleMode={titleMode}
            truthReplayActive={truthReplayActive}
            flashActive={Boolean(activeFlash)}
          />
          <PovCameraRig
            enabled={povMode}
            sceneKey={scene?.id ?? "title"}
            detective={effectiveDetectiveOverride}
            lookOffsetRef={povLookRef}
            flashActive={Boolean(activeFlash)}
            reducedMotion={reducedMotion}
          />
          {povMode && effectiveDetectiveOverride && (
            <pointLight
              position={[effectiveDetectiveOverride.x, 1.72, effectiveDetectiveOverride.z]}
              intensity={0.55}
              color="#fff0e6"
              distance={6.5}
              decay={2}
            />
          )}

          <AtmosphericVoid
            stress={stress}
            timePct={timePct}
            timeDelta={timeDelta}
            themeTint={themeTint}
          />

          {/* Three-point stylized matte lighting (moody Timelie coral key vs cool cyan rim) */}
          <ambientLight intensity={0.28} color="#f5e3df" />
          <hemisphereLight args={["#e88b82", "#141a2b", 0.36]} />
          <directionalLight
            position={[9, 15, 7]}
            intensity={1.15}
            color="#ffcfb8"
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-camera-left={-9}
            shadow-camera-right={9}
            shadow-camera-top={9}
            shadow-camera-bottom={-9}
            shadow-bias={-0.0005}
          />
          <directionalLight position={[-10, 8, -8]} intensity={0.62} color="#67e8f9" />
          <pointLight
            position={[0, 3.2, 0]}
            intensity={stress > 0.3 ? 1.5 : 0.42}
            color={stress > 0.3 ? "#ef4444" : "#f7a8b8"}
            distance={12}
          />

          {/* Active Floating Architectural Island (click any walkable floor tile to walk!) */}
          {islandTheme === "watch_shop" && <ShopIsland onFloorClick={handleFloorClick} />}
          {islandTheme === "station_alley" && <AlleyIsland onFloorClick={handleFloorClick} />}
          {islandTheme === "glass_study" && <StudyIsland onFloorClick={handleFloorClick} />}

          <DetectiveWalkController walkStateRef={walkStateRef} onPoseUpdate={setDetectiveOverride} />

          {/* Active Click-to-Walk target path & pulsing cyan destination diamond */}
          {walkPathPts.length >= 2 && (
            <group>
              <Line points={walkPathPts} color="#22d3ee" lineWidth={2.5} transparent opacity={0.85} />
              <mesh
                position={[
                  walkPathPts[walkPathPts.length - 1][0],
                  0.024,
                  walkPathPts[walkPathPts.length - 1][2],
                ]}
                rotation={[-Math.PI / 2, 0, Math.PI / 4]}
              >
                <ringGeometry args={[0.16, 0.23, 4]} />
                <meshBasicMaterial color="#22d3ee" transparent opacity={0.92} />
              </mesh>
            </group>
          )}

          {/* Mental Limit crimson floor shockwave ring */}
          <FloorRingFX stress={stress} limitHitPulse={limitHitPulse} />

          {/* Luminous floor A* movement paths for timeline-controlled actors (not the free-roaming detective) */}
          {routedActors
            .filter((actor) => actor.role !== "detective")
            .map((actor) => (
              <ActorPathRibbon
                key={`path-${actor.id}`}
                track={actor}
                highlighted={selectedActorId === actor.id}
              />
            ))}

          {/* Live Scene Actors (hide detective's own mesh in POV so camera never clips inside head) */}
          {routedActors
            .filter((actor) => !(povMode && actor.role === "detective"))
            .map((actor) => (
              <StylizedActor
                key={actor.id}
                track={actor}
                timePct={timePct}
                timeDelta={timeDelta}
                selected={selectedActorId === actor.id}
                override={actor.role === "detective" ? effectiveDetectiveOverride : null}
                modelKeyOverride={
                  actor.role === "victim"
                    ? islandTheme === "station_alley"
                      ? "victim_commuter"
                      : islandTheme === "glass_study"
                        ? "victim_tycoon"
                        : "victim_watchmaker"
                    : null
                }
                onSelect={() => onSelectActor?.(actor.id)}
              />
            ))}

          {scene &&
            scene.props.map((prop) => (
              <KineticClueProp key={prop.id} track={prop} timePct={timePct} />
            ))}

          {scene &&
            !truthReplayActive &&
            scene.hotspots.map((hs) => (
              <HotspotPad
                key={hs.id}
                hotspot={hs}
                islandTheme={islandTheme}
                timePct={timePct}
                pinned={pinnedHotspotIds.has(hs.id)}
                onPin={(clicked) => onPinHotspot?.(clicked)}
              />
            ))}

          {/* Brief Hidden-Truth Ghost Silhouette revealed during Force Recall overload */}
          {activeFlash && (
            <group position={[activeFlash.ghost_x, 0, activeFlash.ghost_z]} rotation={[0, Math.PI / 5, 0]}>
              <ActorFigure
                role={activeFlash.ghost_actor_role}
                accentColor="#ef4444"
                pose={activeFlash.ghost_pose}
                ghostOpacity={0.72}
                ghostColor={activeFlash.is_overdrive ? "#ff5c7c" : "#ffffff"}
              />
            </group>
          )}

          {/* Subtle selective bloom + migraine vignette + slight chromatic shift */}
          {!reducedMotion && (
            <EffectComposer key={povMode ? "pov" : "iso"} multisampling={0}>
              <Bloom mipmapBlur luminanceThreshold={1.08} intensity={0.42} />
              <Vignette offset={0.28} darkness={0.38 + stress * 0.34} />
              <ChromaticAberration offset={chromaOffset} radialModulation={false} modulationOffset={0.15} />
            </EffectComposer>
          )}
        </Canvas>
      </WebGLErrorBoundary>
    </div>
  );
}
