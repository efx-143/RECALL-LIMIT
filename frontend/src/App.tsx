import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "./api/client";
import { audioEngine } from "./audio/synth";
import { loadAssetManifest } from "./engine3d/modelManifest";
import { sampleActorAtTime } from "./engine3d/interpolation";
import { SceneCanvas } from "./engine3d/SceneCanvas";
import { CaseBriefingModal } from "./hud/CaseBriefingModal";
import { DeductionModal } from "./hud/DeductionModal";
import { DemoGuide } from "./hud/DemoGuide";
import { EvidenceBoard } from "./hud/EvidenceBoard";
import { FlashOverlay } from "./hud/FlashOverlay";
import { ForceRecallDiamond } from "./hud/ForceRecallDiamond";
import { InterrogationDrawer } from "./hud/InterrogationDrawer";
import { StepChevrons } from "./hud/StepChevrons";
import { TimelineScrubber } from "./hud/TimelineScrubber";
import { TitleScreen } from "./hud/TitleScreen";
import { TopDiamondNav } from "./hud/TopDiamondNav";
import { VerdictReplayHUD } from "./hud/VerdictReplayHUD";
import type {
  ClientCase,
  ForceFlashItem,
  Hotspot,
  SceneId,
  SuspectId,
  VerdictResponse,
} from "./types/case";

const STORAGE_KEY = "recall_limit_active_case_id";

export default function App() {
  const [caseData, setCaseData] = useState<ClientCase | null>(null);
  const [activeSceneId, setActiveSceneId] = useState<SceneId>("A");
  const [timePct, setTimePct] = useState(100);
  const [timeDelta, setTimeDelta] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [truthReplayActive, setTruthReplayActive] = useState(false);
  const [shatterFx, setShatterFx] = useState(false);

  const [loadingCase, setLoadingCase] = useState(false);
  const [missingKeyDetail, setMissingKeyDetail] = useState<string | null>(null);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [savedCaseId, setSavedCaseId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const [activeDrawer, setActiveDrawer] = useState<"none" | "evidence" | "interrogate" | "deduction">("none");
  const [selectedActorId, setSelectedActorId] = useState<string | null>("detective");
  const [limitHitPulse, setLimitHitPulse] = useState(0);
  const lastLimitHitRef = useRef(0);
  const limitPulseTimerRef = useRef<number | null>(null);
  const [activeFlash, setActiveFlash] = useState<ForceFlashItem | null>(null);
  const [flashBusy, setFlashBusy] = useState(false);
  const [interrogateBusy, setInterrogateBusy] = useState(false);
  const [interrogateError, setInterrogateError] = useState<string | null>(null);
  const [deductionBusy, setDeductionBusy] = useState(false);
  const [deductionError, setDeductionError] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<VerdictResponse | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [hasRewound, setHasRewound] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [visitedOtherScene, setVisitedOtherScene] = useState(false);
  const [showBriefing, setShowBriefing] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const [inspectedHotspot, setInspectedHotspot] = useState<{ sceneId: SceneId; hotspot: Hotspot } | null>(null);
  const [povMode, setPovMode] = useState(false);

  const togglePov = useCallback(() => {
    audioEngine.playUiClick();
    setPovMode((v) => !v);
  }, []);

  const prevTimeRef = useRef(100);
  const lastFrameRef = useRef<number | null>(null);

  useEffect(() => {
    void loadAssetManifest();
    const unlockOnce = () => audioEngine.unlock();
    window.addEventListener("pointerdown", unlockOnce, { once: true });
    window.addEventListener("keydown", unlockOnce, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlockOnce);
      window.removeEventListener("keydown", unlockOnce);
    };
  }, []);

  useEffect(() => {
    audioEngine.setReplayMode(truthReplayActive);
  }, [truthReplayActive]);

  const activeScene = useMemo(() => {
    if (!caseData) return null;
    return caseData.scenes.find((s) => s.id === activeSceneId) ?? caseData.scenes[0];
  }, [caseData, activeSceneId]);

  const pinnedHotspotIds = useMemo(() => {
    const s = new Set<string>();
    caseData?.pinned_hotspots.forEach((p) => {
      if (p.scene_id === activeSceneId) s.add(p.hotspot_id);
    });
    return s;
  }, [caseData, activeSceneId]);

  const limit = activeScene?.mental_limit_pct ?? 64;
  const truthUnlocked = Boolean(caseData?.truth_unlocked);
  const stress = useMemo(() => {
    if (!activeScene || truthUnlocked) return 0;
    const dist = timePct - limit;
    if (dist > 10) return 0;
    return Math.max(0, Math.min(1, 1 - dist / 10));
  }, [activeScene, timePct, limit, truthUnlocked]);

  useEffect(() => {
    audioEngine.updateStress(stress);
  }, [stress]);

  // Clean up single-shot limit pulse timer on unmount
  useEffect(() => {
    return () => {
      if (limitPulseTimerRef.current !== null) {
        window.clearTimeout(limitPulseTimerRef.current);
      }
    };
  }, []);

  // Reset limit pulse immediately when moving safely away from the barrier
  useEffect(() => {
    if (timePct > limit + 1 && limitHitPulse !== 0) {
      if (limitPulseTimerRef.current !== null) {
        window.clearTimeout(limitPulseTimerRef.current);
        limitPulseTimerRef.current = null;
      }
      setLimitHitPulse(0);
    }
  }, [timePct, limit, limitHitPulse]);

  // Fade timeDelta gently back toward 0 when user stops dragging
  useEffect(() => {
    if (isPlaying || Math.abs(timeDelta) < 0.02) return;
    const id = window.setTimeout(() => setTimeDelta(0), 120);
    return () => window.clearTimeout(id);
  }, [timeDelta, isPlaying]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const handleTimeChange = useCallback(
    (next: number) => {
      const clamped = truthUnlocked ? Math.max(0, Math.min(100, next)) : Math.max(limit, Math.min(100, next));
      const delta = clamped - prevTimeRef.current;
      prevTimeRef.current = clamped;
      setTimeDelta(delta);
      setTimePct(clamped);
      if (clamped < 92) setHasRewound(true);
      if (Math.abs(delta) > 0.05) {
        audioEngine.playScrubTick(delta);
      }
    },
    [limit, truthUnlocked]
  );

  const handleLimitHit = useCallback(() => {
    const now = performance.now();
    if (now - lastLimitHitRef.current < 750) return;
    lastLimitHitRef.current = now;
    setLimitHitPulse(1);
    audioEngine.playLimitBounce();
    if (limitPulseTimerRef.current !== null) {
      window.clearTimeout(limitPulseTimerRef.current);
    }
    limitPulseTimerRef.current = window.setTimeout(() => {
      setLimitHitPulse(0);
      limitPulseTimerRef.current = null;
    }, 350);
  }, []);

  const handleSelectScene = useCallback(
    (id: SceneId) => {
      audioEngine.playUiClick();
      if (limitPulseTimerRef.current !== null) {
        window.clearTimeout(limitPulseTimerRef.current);
        limitPulseTimerRef.current = null;
      }
      setLimitHitPulse(0);
      setActiveSceneId(id);
      setInspectedHotspot(null);
      if (id !== "A") setVisitedOtherScene(true);
      const nextT = truthReplayActive ? 0 : 100;
      prevTimeRef.current = nextT;
      setTimePct(nextT);
      setTimeDelta(0);
      setIsPlaying(truthReplayActive);
    },
    [truthReplayActive]
  );

  // Playback / Truth Replay animation loop
  useEffect(() => {
    if (!isPlaying || !activeScene) {
      lastFrameRef.current = null;
      return;
    }
    let raf = 0;
    const step = (now: number) => {
      if (lastFrameRef.current === null) lastFrameRef.current = now;
      const dt = Math.min(0.05, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      const speed = truthReplayActive ? 7.5 : 10;
      setTimePct((prev) => {
        const next = prev + speed * dt;
        if (next >= 100) {
          prevTimeRef.current = 100;
          setTimeDelta(0);
          if (truthReplayActive) {
            if (activeSceneId === "A") {
              setActiveSceneId("B");
              prevTimeRef.current = 0;
              return 0;
            }
            if (activeSceneId === "B") {
              setActiveSceneId("C");
              prevTimeRef.current = 0;
              return 0;
            }
            setIsPlaying(false);
            return 100;
          }
          setIsPlaying(false);
          return 100;
        }
        prevTimeRef.current = next;
        setTimeDelta(speed * dt);
        return next;
      });
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, activeScene, truthReplayActive, activeSceneId]);

  const handleBeginCase = useCallback(async () => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setLoadingCase(true);
    setGlobalError(null);
    setMissingKeyDetail(null);
    try {
      const fresh = await api.generateCase();
      setCaseData(fresh);
      setActiveSceneId("A");
      setDemoMode(false);
      setVisitedOtherScene(false);
      setShowBriefing(true);
      setVerdict(null);
      setTruthReplayActive(false);
      setActiveDrawer("none");
      setInspectedHotspot(null);
      setHasRewound(false);
      prevTimeRef.current = 100;
      setTimePct(100);
      setTimeDelta(0);
      try {
        localStorage.setItem(STORAGE_KEY, fresh.case_id);
        setSavedCaseId(fresh.case_id);
      } catch {
        // ignore storage restrictions
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) {
        setMissingKeyDetail(err.message);
      } else {
        setGlobalError(err instanceof Error ? err.message : "Failed to generate case.");
      }
    } finally {
      setLoadingCase(false);
    }
  }, []);

  const handleStartDemo = useCallback(async () => {
    audioEngine.unlock();
    audioEngine.playUiClick();
    setLoadingCase(true);
    setGlobalError(null);
    setMissingKeyDetail(null);
    try {
      const demo = await api.startDemoCase();
      setCaseData(demo);
      setActiveSceneId("A");
      setDemoMode(true);
      setVisitedOtherScene(false);
      setShowBriefing(true);
      setVerdict(null);
      setTruthReplayActive(false);
      setActiveDrawer("none");
      setInspectedHotspot(null);
      setHasRewound(false);
      prevTimeRef.current = 100;
      setTimePct(100);
      setTimeDelta(0);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : "Failed to start demo walkthrough.");
    } finally {
      setLoadingCase(false);
    }
  }, []);

  const handleResumeCase = useCallback(async () => {
    if (!savedCaseId) return;
    audioEngine.unlock();
    setLoadingCase(true);
    setGlobalError(null);
    try {
      const loaded = await api.getCase(savedCaseId);
      setCaseData(loaded);
      setDemoMode(loaded.case_id.startsWith("demo-"));
      setVisitedOtherScene(false);
      setActiveSceneId("A");
      prevTimeRef.current = 100;
      setTimePct(100);
    } catch {
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
      setSavedCaseId(null);
      setGlobalError("Previous case expired. Click BEGIN to generate a fresh mystery.");
    } finally {
      setLoadingCase(false);
    }
  }, [savedCaseId]);

  const handlePinHotspot = useCallback(
    async (hotspot: Hotspot) => {
      if (!caseData) return;
      setInspectedHotspot({ sceneId: activeSceneId, hotspot });
      const alreadyPinned = caseData.pinned_hotspots.some(
        (p) => p.scene_id === activeSceneId && p.hotspot_id === hotspot.id
      );
      if (alreadyPinned) {
        audioEngine.playUiClick();
        return;
      }
      audioEngine.playPinClue();
      try {
        const updated = await api.pinHotspot(caseData.case_id, activeSceneId, hotspot.id);
        setCaseData(updated);
        showToast(`Pinned: ${hotspot.label}`);
      } catch (err) {
        showToast(err instanceof Error ? err.message : "Could not pin evidence.");
      }
    },
    [caseData, activeSceneId, showToast]
  );

  const handleForceRecall = useCallback(async () => {
    if (!caseData || !activeScene || truthUnlocked || flashBusy) return;
    audioEngine.playForceRecall();
    setFlashBusy(true);
    try {
      const res = await api.forceFlash(caseData.case_id, activeScene.id);
      setCaseData(res.case);
      setActiveFlash(res.flash);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Force Recall failed.");
    } finally {
      setFlashBusy(false);
    }
  }, [caseData, activeScene, truthUnlocked, flashBusy, showToast]);

  const handleAskSuspect = useCallback(
    async (suspectId: SuspectId, question: string) => {
      if (!caseData) return;
      setInterrogateBusy(true);
      setInterrogateError(null);
      try {
        const res = await api.interrogate(caseData.case_id, suspectId, question);
        setCaseData(res.case);
        audioEngine.playUiClick();
      } catch (err) {
        setInterrogateError(err instanceof Error ? err.message : "Interrogation request failed.");
      } finally {
        setInterrogateBusy(false);
      }
    },
    [caseData]
  );

  const triggerTruthUnlockShatter = useCallback(() => {
    setShatterFx(true);
    audioEngine.playTruthShatter();
    window.setTimeout(() => setShatterFx(false), 1100);
  }, []);

  const handleEvaluateDeduction = useCallback(
    async (payload: {
      mastermind: string;
      other_victims_reason: string;
      scapegoat_role: string;
      reveal_truth?: boolean;
    }) => {
      if (!caseData) return;
      setDeductionBusy(true);
      setDeductionError(null);
      try {
        const res = await api.evaluateDeduction({
          case_id: caseData.case_id,
          ...payload,
        });
        const wasUnlocked = caseData.truth_unlocked;
        setCaseData(res.case);
        setVerdict(res);
        audioEngine.playVerdictStamp();
        if (res.truth_unlocked && !wasUnlocked) {
          triggerTruthUnlockShatter();
        }
      } catch (err) {
        setDeductionError(err instanceof Error ? err.message : "Deduction grading failed.");
      } finally {
        setDeductionBusy(false);
      }
    },
    [caseData, triggerTruthUnlockShatter]
  );

  const handleStartTruthReplay = useCallback(() => {
    setActiveDrawer("none");
    setTruthReplayActive(true);
    setActiveSceneId("A");
    prevTimeRef.current = 0;
    setTimePct(0);
    setTimeDelta(0.5);
    setIsPlaying(true);
    triggerTruthUnlockShatter();
  }, [triggerTruthUnlockShatter]);

  // Step ≪ / ≫ jump between key timeline anchors
  const eventAnchors = useMemo(() => {
    if (!activeScene) return [100];
    const pts = new Set<number>([truthUnlocked ? 0 : activeScene.mental_limit_pct, 100]);
    activeScene.hotspots.forEach((h) => pts.add(Math.round((h.t_min + h.t_max) / 2)));
    return Array.from(pts).sort((a, b) => a - b);
  }, [activeScene, truthUnlocked]);

  const jumpEvent = useCallback(
    (dir: -1 | 1) => {
      audioEngine.playUiClick();
      if (dir < 0) {
        const prev = [...eventAnchors].reverse().find((p) => p < timePct - 1.5);
        if (prev !== undefined) handleTimeChange(prev);
        else handleLimitHit();
      } else {
        const next = eventAnchors.find((p) => p > timePct + 1.5);
        if (next !== undefined) handleTimeChange(next);
      }
    },
    [eventAnchors, timePct, handleTimeChange, handleLimitHit]
  );

  // Keyboard shortcuts
  useEffect(() => {
    if (!caseData) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (!truthUnlocked && timePct <= limit + 0.5) handleLimitHit();
        else handleTimeChange(timePct - 2.5);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleTimeChange(timePct + 2.5);
      } else if (e.key === " ") {
        e.preventDefault();
        if (timePct >= 99.5) {
          handleTimeChange(truthUnlocked ? 0 : limit);
        }
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === "f") {
        void handleForceRecall();
      } else if (e.key === "1") {
        handleSelectScene("A");
      } else if (e.key === "2") {
        handleSelectScene("B");
      } else if (e.key === "3") {
        handleSelectScene("C");
      } else if (e.key.toLowerCase() === "e") {
        setActiveDrawer((d) => (d === "evidence" ? "none" : "evidence"));
      } else if (e.key.toLowerCase() === "v") {
        togglePov();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [caseData, timePct, limit, truthUnlocked, handleLimitHit, handleTimeChange, handleForceRecall, handleSelectScene, togglePov]);

  const atLimit = Boolean(activeScene && !truthUnlocked && timePct <= limit + 2);
  const overdriveMode = Boolean(
    activeScene &&
      caseData &&
      (caseData.strain_remaining <= 0 || activeScene.flashes_used >= activeScene.max_flashes)
  );

  const visibleUnpinnedClues = useMemo(() => {
    if (!activeScene) return [];
    return activeScene.hotspots.filter(
      (h) => !pinnedHotspotIds.has(h.id) && timePct >= h.t_min - 1 && timePct <= h.t_max + 1
    );
  }, [activeScene, pinnedHotspotIds, timePct]);

  const unpinnedInScene = useMemo(() => {
    if (!activeScene) return [];
    return activeScene.hotspots.filter((h) => !pinnedHotspotIds.has(h.id));
  }, [activeScene, pinnedHotspotIds]);

  const liveBeatText = useMemo(() => {
    if (!activeScene) return "";
    if (atLimit) {
      return `MEMORY FRACTURE (${limit}%) — Your memory breaks here. Click the pulsing ◇ FORCE RECALL button (bottom-right) or press F to uncover what happened during the blackout!`;
    }
    if (timePct >= 95) {
      return `${activeScene.summary} Rewind the white ◇ left to see events unfold backward.`;
    }
    const beats: string[] = [];
    for (const actor of activeScene.actors) {
      if (actor.role === "detective") continue;
      const s = sampleActorAtTime(actor, timePct);
      if (actor.role === "victim") {
        beats.push(
          s.pose === "fallen"
            ? `${actor.name} has collapsed here.`
            : `${actor.name} is still alive at this moment.`
        );
      } else if (s.pose === "clutching_head") {
        beats.push(`${actor.name} clutches their head mid-blackout.`);
      } else if (s.pose === "leaning" || s.pose === "reaching") {
        beats.push(`${actor.name} leans closely over the scene.`);
      } else if (s.pose === "walking") {
        beats.push(`${actor.name} is moving across the room.`);
      }
    }
    if (visibleUnpinnedClues.length > 0) {
      beats.push(
        `${visibleUnpinnedClues.length} glowing clue${visibleUnpinnedClues.length > 1 ? "s" : ""} visible now — click the ◆ badge in 3D.`
      );
    }
    return beats.join(" ") || activeScene.summary;
  }, [activeScene, atLimit, limit, timePct, visibleUnpinnedClues.length]);

  const nextStepHint = useMemo(() => {
    if (!caseData || !activeScene) return "";
    if (truthUnlocked) {
      return "Truth unlocked! Press Play (▷) or switch A/B/C to watch the full 0% → 100% replay.";
    }
    if (unpinnedInScene.length > 0) {
      const next = unpinnedInScene[0];
      return `Find "${next.label}" (visible ${next.t_min}%–${next.t_max}%). Click ◆ Clues below to jump right to it.`;
    }
    if (activeScene.flashes_used < activeScene.max_flashes) {
      return atLimit
        ? "Hit the pulsing ◇ FORCE RECALL diamond (bottom-right) or press F to break through the blackout!"
        : `Rewind to the crimson LIMIT ${limit}% barrier (or click ⚡ Flashes below) to unlock a hidden memory flash.`;
    }
    const otherScene = caseData.scenes.find((sc) => {
      if (sc.id === activeScene.id) return false;
      const pinnedCount = caseData.pinned_hotspots.filter((p) => p.scene_id === sc.id).length;
      return pinnedCount < sc.hotspots.length || sc.flashes_used < sc.max_flashes;
    });
    if (otherScene) {
      return `Scene ${activeScene.id} complete! Switch to ${otherScene.id} · ${otherScene.title} from the top bar.`;
    }
    const totalTurns = caseData.suspects.reduce((sum, s) => sum + s.turns_used, 0);
    if (totalTurns < 2) {
      return "Click SUSPECTS to interrogate the Salesman and Insider with the clues you found.";
    }
    return "Ready! Click SOLVE in the top bar to accuse the real mastermind and unlock the full Truth Replay.";
  }, [caseData, activeScene, truthUnlocked, unpinnedInScene, atLimit, limit]);

  const handleJumpToClue = useCallback(() => {
    if (!activeScene) return;
    if (unpinnedInScene.length > 0) {
      const target = unpinnedInScene[0];
      const jumpT = Math.max(truthUnlocked ? 0 : limit, Math.round((target.t_min + target.t_max) / 2));
      handleTimeChange(jumpT);
      setInspectedHotspot({ sceneId: activeScene.id, hotspot: target });
      audioEngine.playUiClick();
    } else {
      setActiveDrawer("evidence");
    }
  }, [activeScene, unpinnedInScene, truthUnlocked, limit, handleTimeChange]);

  const handleJumpToLimit = useCallback(() => {
    if (!activeScene) return;
    handleTimeChange(limit);
    handleLimitHit();
  }, [activeScene, limit, handleTimeChange, handleLimitHit]);

  return (
    <div className="app-shell">
      <SceneCanvas
        scene={activeScene}
        titleMode={!caseData}
        povMode={povMode && Boolean(caseData)}
        timePct={timePct}
        timeDelta={timeDelta}
        stress={stress}
        limitHitPulse={limitHitPulse}
        activeFlash={activeFlash}
        pinnedHotspotIds={pinnedHotspotIds}
        selectedActorId={selectedActorId}
        truthReplayActive={truthReplayActive}
        onSelectActor={(id) => {
          audioEngine.playUiClick();
          setSelectedActorId(id);
        }}
        onPinHotspot={(hs) => void handlePinHotspot(hs)}
      />

      {/* Dynamic radial migraine vignette when approaching Mental Limit */}
      {stress > 0.05 && (
        <div
          className="stress-vignette"
          style={{ opacity: stress * 0.65 }}
          aria-hidden="true"
        />
      )}

      {!caseData ? (
        <TitleScreen
          loading={loadingCase}
          missingKeyDetail={missingKeyDetail}
          error={globalError}
          hasSavedCase={Boolean(savedCaseId)}
          onBegin={() => void handleBeginCase()}
          onPlayDemo={() => void handleStartDemo()}
          onResume={() => void handleResumeCase()}
        />
      ) : (
        <>
          {truthReplayActive && activeScene ? (
            <VerdictReplayHUD
              scene={activeScene}
              timePct={timePct}
              povMode={povMode}
              onTogglePov={togglePov}
              onSelectScene={handleSelectScene}
              onExitReplay={() => {
                setTruthReplayActive(false);
                setIsPlaying(false);
              }}
            />
          ) : (
            <TopDiamondNav
              caseData={caseData}
              activeSceneId={activeSceneId}
              activeDrawer={activeDrawer}
              muted={muted}
              povMode={povMode}
              onTogglePov={togglePov}
              onSelectScene={handleSelectScene}
              onToggleDrawer={(drawer) => {
                audioEngine.playUiClick();
                setActiveDrawer((curr) => (curr === drawer ? "none" : drawer));
              }}
              onOpenBriefing={() => {
                audioEngine.playUiClick();
                setShowBriefing(true);
              }}
              onToggleMute={() => setMuted(audioEngine.toggleMute())}
              onNewCase={() => void handleBeginCase()}
            />
          )}

          {demoMode && !truthReplayActive && !showBriefing && activeDrawer === "none" && !activeFlash && (
            <DemoGuide
              limit={limit}
              atLimit={atLimit}
              pinnedCount={caseData.pinned_hotspots.length}
              flashCount={caseData.revealed_flashes.length}
              visitedOtherScene={visitedOtherScene}
              interrogationTurns={caseData.suspects.reduce((sum, s) => sum + s.turns_used, 0)}
              truthUnlocked={truthUnlocked}
              onSkip={() => setDemoMode(false)}
              onPlayLive={() => void handleBeginCase()}
            />
          )}

          {/* Upgraded Bottom-Left Live Scene Dossier, Progress Pills & Next-Step Hint */}
          {activeScene && !truthReplayActive && !showBriefing && (
            <div className={`scene-context-chip glass-panel ${atLimit ? "at-limit" : ""}`}>
              <div className="scene-context-head">
                <span className="scene-context-victim">
                  <span className="victim-dot" /> VICTIM: {activeScene.victim_name}
                </span>
                <div className="scene-head-actions">
                  <button
                    type="button"
                    className={`scene-briefing-btn ${showHint ? "active" : ""}`}
                    onClick={() => {
                      audioEngine.playUiClick();
                      setShowHint((h) => !h);
                    }}
                  >
                    HINT
                  </button>
                  <button
                    type="button"
                    className="scene-briefing-btn"
                    onClick={() => {
                      audioEngine.playUiClick();
                      setShowBriefing(true);
                    }}
                  >
                    STORY
                  </button>
                </div>
              </div>
              <p className="scene-victim-profile">{activeScene.victim_profile}</p>
              <p className={`scene-live-beat ${atLimit ? "limit" : ""}`}>
                <strong>NOW ({Math.round(timePct)}%):</strong> {liveBeatText}
              </p>
              <div className="scene-progress-pills">
                <button type="button" className="scene-pill-btn" onClick={handleJumpToClue}>
                  ◆ Clues {activeScene.hotspots.length - unpinnedInScene.length}/{activeScene.hotspots.length}
                </button>
                <button type="button" className="scene-pill-btn amber" onClick={handleJumpToLimit}>
                  ⚡ Flashes {activeScene.flashes_used}/{activeScene.max_flashes}
                </button>
                <button
                  type="button"
                  className="scene-pill-btn"
                  onClick={() => {
                    audioEngine.playUiClick();
                    setActiveDrawer("interrogate");
                  }}
                >
                  Suspects
                </button>
              </div>
              {showHint && nextStepHint && (
                <div className="scene-hint-box">
                  <span className="scene-hint-kicker">NEXT STEP:</span> {nextStepHint}
                </div>
              )}
            </div>
          )}

          {/* Clue Discovery Pop-Up Card shown whenever player clicks a 3D clue badge */}
          {inspectedHotspot && !truthReplayActive && activeDrawer === "none" && !activeFlash && (
            <div className="clue-discovery-card glass-panel" role="dialog" aria-label="Inspected clue">
              <div className="clue-card-head">
                <span className="clue-card-eyebrow">
                  ◆ CLUE INSPECTED · SCENE {inspectedHotspot.sceneId}
                </span>
                <button
                  type="button"
                  className="clue-card-close"
                  onClick={() => setInspectedHotspot(null)}
                  aria-label="Dismiss clue card"
                >
                  ✕
                </button>
              </div>
              <h4 className="clue-card-title">{inspectedHotspot.hotspot.label}</h4>
              <p className="clue-card-body">{inspectedHotspot.hotspot.observation}</p>
              <div className="clue-card-actions">
                <button
                  type="button"
                  className="hud-outline-btn"
                  onClick={() => {
                    setInspectedHotspot(null);
                    setActiveDrawer("evidence");
                  }}
                >
                  VIEW ALL CLUES
                </button>
                <button
                  type="button"
                  className="hud-outline-btn primary"
                  onClick={() => setInspectedHotspot(null)}
                >
                  GOT IT
                </button>
              </div>
            </div>
          )}

          <CaseBriefingModal
            open={showBriefing}
            caseData={caseData}
            onEnter={() => {
              audioEngine.playUiClick();
              setShowBriefing(false);
            }}
          />

          {povMode && !showBriefing && activeDrawer === "none" && !activeFlash && (
            <div className="pov-hud-frame" aria-hidden="true">
              <span className="pov-corner tl" />
              <span className="pov-corner tr" />
              <span className="pov-corner bl" />
              <span className="pov-corner br" />
              <div className="pov-hint-pill">
                <span className="pov-live-dot" />
                DETECTIVE POV · Drag to look · Click floor to walk · Press V for ISO
              </div>
            </div>
          )}

          {/* Subtle side edge ≪ / ≫ event-jump buttons */}
          <StepChevrons onPrev={() => jumpEvent(-1)} onNext={() => jumpEvent(1)} />

          {/* Bottom thin white Timelie-inspired Timeline Scrubber */}
          {activeScene && (
            <TimelineScrubber
              scene={activeScene}
              timePct={timePct}
              isPlaying={isPlaying}
              truthUnlocked={truthUnlocked}
              shatterFx={shatterFx}
              flashes={caseData.revealed_flashes}
              pinnedIds={pinnedHotspotIds}
              showHint={!hasRewound}
              onChangeTime={handleTimeChange}
              onLimitHit={handleLimitHit}
              onTogglePlay={() => {
                audioEngine.playUiClick();
                if (timePct >= 99.5) {
                  handleTimeChange(truthUnlocked ? 0 : limit);
                }
                setIsPlaying((p) => !p);
              }}
            />
          )}

          {/* Bottom-right hollow white diamond housing rotating polyhedron: FORCE RECALL */}
          <ForceRecallDiamond
            atLimit={atLimit}
            truthUnlocked={truthUnlocked}
            overdriveMode={overdriveMode}
            busy={flashBusy}
            onTrigger={() => void handleForceRecall()}
          />

          <EvidenceBoard
            open={activeDrawer === "evidence"}
            caseData={caseData}
            onClose={() => setActiveDrawer("none")}
            onOpenInterrogate={() => setActiveDrawer("interrogate")}
            onOpenDeduction={() => setActiveDrawer("deduction")}
          />

          <InterrogationDrawer
            open={activeDrawer === "interrogate"}
            caseData={caseData}
            busy={interrogateBusy}
            error={interrogateError}
            onClose={() => setActiveDrawer("none")}
            onAsk={handleAskSuspect}
          />

          <DeductionModal
            open={activeDrawer === "deduction"}
            caseData={caseData}
            verdict={verdict}
            busy={deductionBusy}
            error={deductionError}
            onClose={() => setActiveDrawer("none")}
            onSubmit={handleEvaluateDeduction}
            onStartTruthReplay={handleStartTruthReplay}
          />

          <FlashOverlay flash={activeFlash} onDismiss={() => setActiveFlash(null)} />
        </>
      )}

      {toast && <div className="hud-toast">{toast}</div>}
    </div>
  );
}
