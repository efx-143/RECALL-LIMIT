import { useRef, useState } from "react";
import type { ClientScene, ForceFlashItem } from "../types/case";

interface TimelineScrubberProps {
  scene: ClientScene;
  timePct: number;
  isPlaying: boolean;
  truthUnlocked: boolean;
  shatterFx: boolean;
  flashes: ForceFlashItem[];
  pinnedIds: Set<string>;
  showHint: boolean;
  onChangeTime: (t: number) => void;
  onLimitHit: () => void;
  onTogglePlay: () => void;
}

/**
 * Exact Timelie-inspired razor-thin white timeline scrubber:
 * - Outlined Play/Pause triangle (▷ / ‖) on far left
 * - Hollow rotated white diamond thumb (◇)
 * - Tiny white vertical event ticks right beneath the line
 * - Flickering crimson Fracture Zone [0, mental_limit_pct] with spring rubber-band bounce
 */
export function TimelineScrubber({
  scene,
  timePct,
  isPlaying,
  truthUnlocked,
  shatterFx,
  flashes,
  pinnedIds,
  showHint,
  onChangeTime,
  onLimitHit,
  onTogglePlay,
}: TimelineScrubberProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const hitLimitInDragRef = useRef(false);
  const bounceTimersRef = useRef<number[]>([]);
  const [dragging, setDragging] = useState(false);
  const [bounceOffset, setBounceOffset] = useState(0);
  const limit = scene.mental_limit_pct;

  const clearBounceTimers = () => {
    bounceTimersRef.current.forEach((id) => window.clearTimeout(id));
    bounceTimersRef.current = [];
  };

  const resolveFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rawPct = ((clientX - rect.left) / Math.max(rect.width, 1)) * 100;
    const clamped = Math.max(0, Math.min(100, rawPct));
    if (!truthUnlocked && clamped < limit) {
      onChangeTime(limit);
      if (!hitLimitInDragRef.current) {
        hitLimitInDragRef.current = true;
        onLimitHit();
        clearBounceTimers();
        const overshot = Math.min(limit - clamped, 8);
        setBounceOffset(-overshot * 0.4);
        bounceTimersRef.current.push(
          window.setTimeout(() => setBounceOffset(1.8), 70),
          window.setTimeout(() => setBounceOffset(0), 160)
        );
      }
      return;
    }
    if (clamped > limit + 2) {
      hitLimitInDragRef.current = false;
    }
    onChangeTime(clamped);
  };

  const sceneFlashes = flashes.filter((f) => f.scene_id === scene.id);

  return (
    <div className="timeline-bar-wrap">
      {/* Outlined Play / Pause triangle on far left */}
      <button
        type="button"
        className="timeline-play-btn"
        aria-label={isPlaying ? "Pause timeline" : "Play timeline"}
        onClick={onTogglePlay}
      >
        {isPlaying ? (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="white" strokeWidth="1.5">
            <rect x="6" y="5" width="4" height="14" />
            <rect x="14" y="5" width="4" height="14" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="white" strokeWidth="1.5">
            <polygon points="6,4 20,12 6,20" />
          </svg>
        )}
      </button>

      {/* Thin white scrubber track with generous 44px touch hitbox */}
      <div
        ref={trackRef}
        className={`timeline-track-hitbox ${dragging ? "dragging" : ""}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          resolveFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          resolveFromClientX(e.clientX);
        }}
        onPointerUp={() => {
          hitLimitInDragRef.current = false;
          setDragging(false);
        }}
        onPointerCancel={() => {
          hitLimitInDragRef.current = false;
          setDragging(false);
        }}
      >
        {/* Full base hairline */}
        <div className="timeline-line" />

        {/* Crimson locked Fracture Zone [0, mental_limit_pct] */}
        {!truthUnlocked && (
          <div className="timeline-fracture-zone" style={{ width: `${limit}%` }}>
            <svg className="fracture-ecg" viewBox="0 0 200 20" preserveAspectRatio="none">
              <polyline
                fill="none"
                stroke="#ef4444"
                strokeWidth="1.4"
                points="0,10 24,10 34,4 42,16 50,10 86,10 96,2 106,18 115,10 155,10 166,5 174,15 184,10 200,10"
              />
            </svg>
            <div className="limit-lock-marker">
              <span className="limit-diamond" />
              <span className="limit-label">LIMIT {limit}%</span>
            </div>
          </div>
        )}

        {/* Shatter unlock flash line */}
        {shatterFx && <div className="timeline-shatter-burst" />}

        {/* Active illuminated progress line */}
        <div
          className="timeline-active-line"
          style={{
            left: truthUnlocked ? "0%" : `${limit}%`,
            width: `${Math.max(0, timePct - (truthUnlocked ? 0 : limit))}%`,
          }}
        />

        {/* Event tick glyphs strictly beneath the hairline (Image 3 & Image 4 homage) */}
        <div className="timeline-ticks-layer">
          {scene.hotspots.map((hs) => (
            <span
              key={hs.id}
              className={`timeline-tick-glyph ${pinnedIds.has(hs.id) ? "pinned" : ""}`}
              style={{ left: `${(hs.t_min + hs.t_max) / 2}%` }}
              title={hs.label}
            />
          ))}
          {sceneFlashes.map((fl) => (
            <span
              key={fl.id}
              className="timeline-tick-glyph flash"
              style={{ left: `${fl.t_anchor}%` }}
              title={`${fl.sensory_type}: ${fl.text}`}
            />
          ))}
        </div>

        {/* Onboarding hint fades after first rewind past t < 92 */}
        {showHint && !truthUnlocked && (
          <div className="timeline-hint" style={{ left: `${Math.min(82, timePct)}%` }}>
            ← Drag diamond to rewind
          </div>
        )}

        {/* Hollow rotated pure white diamond scrub thumb (◇) */}
        <div
          className={`timeline-thumb ${!truthUnlocked && timePct <= limit + 0.5 ? "at-limit" : ""}`}
          style={{ left: `${Math.max(0, Math.min(100, timePct + bounceOffset))}%` }}
        >
          <span className="thumb-diamond-outer" />
          <span className="thumb-diamond-core" />
        </div>
      </div>

      {/* Tiny crisp time readout */}
      <div className="timeline-pct-readout">{Math.round(timePct)}%</div>
    </div>
  );
}
