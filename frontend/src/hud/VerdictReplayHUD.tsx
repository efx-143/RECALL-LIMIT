import type { ClientScene, SceneId } from "../types/case";

interface VerdictReplayHUDProps {
  scene: ClientScene;
  timePct: number;
  povMode: boolean;
  onTogglePov: () => void;
  onSelectScene: (id: SceneId) => void;
  onExitReplay: () => void;
}

/**
 * Top-center thin white horizontal-ruled cinematic noir caption bar (Image 2 homage)
 * shown during the unredacted 0% -> 100% Truth Replay across all three floating islands.
 */
export function VerdictReplayHUD({ scene, timePct, povMode, onTogglePov, onSelectScene, onExitReplay }: VerdictReplayHUDProps) {
  const caption =
    scene.truth_captions?.find((c) => timePct >= c.t_start && timePct <= c.t_end)?.text ??
    scene.truth_summary ??
    scene.summary;

  return (
    <div className="replay-hud">
      <div className="replay-caption-bar">
        <div className="replay-kicker">
          UNREDACTED REPLAY · ISLAND {scene.id} · {Math.round(timePct)}%
        </div>
        <div className="replay-rule" />
        <p className="replay-caption-text">{caption}</p>
        <div className="replay-rule thin" />
      </div>

      <div className="replay-controls">
        {(["A", "B", "C"] as SceneId[]).map((id) => (
          <button
            key={id}
            type="button"
            className={`replay-island-btn ${scene.id === id ? "active" : ""}`}
            onClick={() => onSelectScene(id)}
          >
            {id}
          </button>
        ))}
        <button
          type="button"
          className={`replay-island-btn pov ${povMode ? "active" : ""}`}
          aria-pressed={povMode}
          onClick={onTogglePov}
        >
          {povMode ? "ISO VIEW" : "POV"}
        </button>
        <button type="button" className="replay-exit-btn" onClick={onExitReplay}>
          EXIT REPLAY
        </button>
      </div>
    </div>
  );
}
