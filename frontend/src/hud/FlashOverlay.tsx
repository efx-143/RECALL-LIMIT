import { useEffect, useState } from "react";
import type { ForceFlashItem } from "../types/case";

interface FlashOverlayProps {
  flash: ForceFlashItem | null;
  onDismiss: () => void;
}

const GLYPHS = "▲◆◇◈⟁⧗░▒▓0123456789ABCDEF";

function scramble(target: string, progress: number): string {
  const revealed = Math.floor(target.length * progress);
  let out = "";
  for (let i = 0; i < target.length; i++) {
    const ch = target[i];
    if (ch === " " || i < revealed) {
      out += ch;
    } else {
      out += GLYPHS[(i * 7 + Math.floor(progress * 40)) % GLYPHS.length];
    }
  }
  return out;
}

/**
 * 2-second Force Recall overload overlay with chromatic prism flash & kinetic
 * scrambled-text clue decoder. Respects prefers-reduced-motion.
 */
export function FlashOverlay({ flash, onDismiss }: FlashOverlayProps) {
  const [displayText, setDisplayText] = useState("");
  const [strobeActive, setStrobeActive] = useState(false);

  useEffect(() => {
    if (!flash) {
      setDisplayText("");
      setStrobeActive(false);
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduced) {
      setStrobeActive(true);
      window.setTimeout(() => setStrobeActive(false), 380);
    }

    const start = performance.now();
    const duration = reduced ? 120 : 1200;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setDisplayText(scramble(flash.text, p));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [flash]);

  if (!flash) return null;

  return (
    <div className={`flash-overlay ${strobeActive ? "strobe" : ""} ${flash.is_overdrive ? "overdrive" : ""}`}>
      <div className="flash-prism-ring" />
      <div className="flash-card glass-panel">
        <div className="flash-meta">
          <span className="flash-badge">{flash.sensory_type.replace("_", " ")}</span>
          <span className="flash-anchor">
            {flash.is_overdrive ? "EMERGENCY OVERDRIVE" : `T = ${Math.round(flash.t_anchor)}%`}
          </span>
        </div>
        <p className="flash-decoded-text">{displayText || flash.text}</p>
        <div className="flash-actions">
          <span className="flash-pinned-note">◇ Pinned to Evidence Board</span>
          <button type="button" className="hud-outline-btn" onClick={onDismiss}>
            CONTINUE
          </button>
        </div>
      </div>
    </div>
  );
}
