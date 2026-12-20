import { useEffect, useState } from "react";

interface TitleScreenProps {
  loading: boolean;
  missingKeyDetail: string | null;
  error: string | null;
  hasSavedCase: boolean;
  onBegin: () => void;
  onPlayDemo: () => void;
  onResume: () => void;
}

const LOADING_PHASES = [
  "WEAVING CRIME ISLANDS...",
  "PLANTING CALLING CARDS...",
  "CALIBRATING MENTAL LIMITS...",
  "SEALING REDACTED TIMELINES...",
];

/**
 * Zero-modal live 3D landing overlay sitting lightly over the gently orbiting
 * floating glass-walled island in coral-rose atmospheric mist.
 */
export function TitleScreen({
  loading,
  missingKeyDetail,
  error,
  hasSavedCase,
  onBegin,
  onPlayDemo,
  onResume,
}: TitleScreenProps) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    if (!loading) {
      setElapsedMs(0);
      return;
    }
    const start = performance.now();
    const id = window.setInterval(() => {
      setElapsedMs(performance.now() - start);
    }, 100);
    return () => window.clearInterval(id);
  }, [loading]);

  const phaseText = LOADING_PHASES[Math.floor(elapsedMs / 1600) % LOADING_PHASES.length];
  const progressPct = Math.min(94, Math.round((1 - Math.exp(-elapsedMs / 4800)) * 100));

  return (
    <div className="title-overlay">
      <div className="title-brand">
        <div className="title-emblem">
          <span className="title-diamond-outer" />
          <span className="title-diamond-inner" />
        </div>
        <h1>RECALL LIMIT</h1>
        <p className="title-tagline">Every memory breaks somewhere.</p>
      </div>

      {missingKeyDetail ? (
        <div className="setup-card glass-panel">
          <span className="badge crimson">GEMINI SETUP REQUIRED</span>
          <h3>Live Mystery Engine Offline</h3>
          <p>{missingKeyDetail}</p>
          <code>export GEMINI_API_KEY=&quot;your-key&quot;</code>
          <div className="setup-card-actions">
            <button type="button" className="hud-outline-btn" onClick={onBegin}>
              RETRY CONNECTION
            </button>
            <button type="button" className="hud-outline-btn primary" disabled={loading} onClick={onPlayDemo}>
              {loading ? "LOADING..." : "DEMO WALKTHROUGH"}
            </button>
          </div>
        </div>
      ) : (
        <div className="title-cta-group">
          <button type="button" className="begin-diamond-btn" disabled={loading} onClick={onBegin}>
            <span className={`begin-diamond-shape ${loading ? "loading" : ""}`} />
            <span className="begin-label">{loading ? "WEAVING" : "BEGIN"}</span>
          </button>

          {loading ? (
            <div className="begin-loading-wrap" role="status" aria-live="polite">
              <div className="begin-loading-track">
                <div className="begin-loading-fill" style={{ width: `${Math.max(8, progressPct)}%` }} />
                <span className="begin-loading-diamond" style={{ left: `${Math.max(8, progressPct)}%` }} />
              </div>
              <div className="begin-loading-meta">
                <span>{phaseText}</span>
                <span>{(elapsedMs / 1000).toFixed(1)}s</span>
              </div>
            </div>
          ) : (
            <div className="title-secondary-row">
              <button type="button" className="demo-mode-btn" onClick={onPlayDemo}>
                DEMO WALKTHROUGH
              </button>
              {hasSavedCase && (
                <button type="button" className="resume-link-btn" onClick={onResume}>
                  RESUME CASE
                </button>
              )}
            </div>
          )}

          {error && <p className="form-error center">{error}</p>}
        </div>
      )}
    </div>
  );
}
