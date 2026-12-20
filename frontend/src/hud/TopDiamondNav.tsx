import { useState } from "react";
import type { ClientCase, SceneId } from "../types/case";

interface TopDiamondNavProps {
  caseData: ClientCase;
  activeSceneId: SceneId;
  activeDrawer: "none" | "evidence" | "interrogate" | "deduction";
  muted: boolean;
  povMode: boolean;
  onTogglePov: () => void;
  onSelectScene: (id: SceneId) => void;
  onToggleDrawer: (drawer: "evidence" | "interrogate" | "deduction") => void;
  onOpenBriefing: () => void;
  onToggleMute: () => void;
  onNewCase: () => void;
}

const SHORT_THEME_NAME: Record<string, string> = {
  watch_shop: "Watch Shop",
  station_alley: "Station Alley",
  glass_study: "Glass Study",
};

export function TopDiamondNav({
  caseData,
  activeSceneId,
  activeDrawer,
  muted,
  povMode,
  onTogglePov,
  onSelectScene,
  onToggleDrawer,
  onOpenBriefing,
  onToggleMute,
  onNewCase,
}: TopDiamondNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const activeScene = caseData.scenes.find((s) => s.id === activeSceneId);
  const clueCount = caseData.pinned_hotspots.length + caseData.revealed_flashes.length;

  return (
    <>
      {/* Top-Left Hollow Rotated White Diamond Switcher + clear MENU caption */}
      <div className="top-left-nav">
        <button
          type="button"
          className={`diamond-nav-btn ${menuOpen ? "open" : ""}`}
          aria-label="Open scene and investigation menu"
          onClick={() => setMenuOpen((v) => !v)}
        >
          <span className="diamond-outline" />
          <svg className="diamond-swap-arcs" viewBox="0 0 64 64" fill="none">
            <path d="M12 24 C14 14, 22 10, 28 11" stroke="white" strokeWidth="1.2" opacity="0.65" />
            <path d="M52 40 C50 50, 42 54, 36 53" stroke="white" strokeWidth="1.2" opacity="0.65" />
          </svg>
          <svg className="diamond-glyph" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="7.5" r="2.6" stroke="white" strokeWidth="1.6" />
            <path d="M6.5 18.5 L9.5 11.5 H14.5 L17.5 18.5" stroke="white" strokeWidth="1.5" strokeLinejoin="round" />
            <text x="12" y="17.2" textAnchor="middle" fill="white" fontSize="6" fontFamily="JetBrains Mono, monospace">
              {activeSceneId}
            </text>
          </svg>
        </button>
        <span className="diamond-nav-caption">{menuOpen ? "CLOSE" : "MENU"}</span>

        {menuOpen && (
          <div className="diamond-menu glass-panel" role="menu">
            <div className="menu-group-label">SWITCH CRIME SCENE</div>
            <div className="scene-list-col">
              {caseData.scenes.map((sc) => {
                const isActive = sc.id === activeSceneId;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    className={`scene-row-btn ${isActive ? "active" : ""}`}
                    onClick={() => {
                      onSelectScene(sc.id);
                      setMenuOpen(false);
                    }}
                  >
                    <span className="scene-row-id">{sc.id}</span>
                    <span className="scene-row-copy">
                      <strong>{sc.title}</strong>
                      <small>
                        Victim: {sc.victim_name} · Limit {sc.mental_limit_pct}%
                      </small>
                    </span>
                    {isActive && <span className="scene-row-active">ACTIVE</span>}
                  </button>
                );
              })}
            </div>
            <div className="menu-divider" />
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onOpenBriefing();
                setMenuOpen(false);
              }}
            >
              <span className="menu-item-copy">
                <strong>Case Briefing</strong>
                <small>Story, victims &amp; goal</small>
              </span>
              <span className="menu-count">STORY</span>
            </button>
            <button
              type="button"
              className={`menu-item ${activeDrawer === "evidence" ? "active" : ""}`}
              onClick={() => {
                onToggleDrawer("evidence");
                setMenuOpen(false);
              }}
            >
              <span className="menu-item-copy">
                <strong>Evidence Board</strong>
                <small>Pinned clues &amp; recall fragments</small>
              </span>
              <span className="menu-count">{clueCount}</span>
            </button>
            <button
              type="button"
              className={`menu-item ${activeDrawer === "interrogate" ? "active" : ""}`}
              onClick={() => {
                onToggleDrawer("interrogate");
                setMenuOpen(false);
              }}
            >
              <span className="menu-item-copy">
                <strong>Interrogate Suspects</strong>
                <small>Question Salesman &amp; Insider</small>
              </span>
              <span className="menu-count">2</span>
            </button>
            <button
              type="button"
              className={`menu-item accent ${activeDrawer === "deduction" ? "active" : ""}`}
              onClick={() => {
                onToggleDrawer("deduction");
                setMenuOpen(false);
              }}
            >
              <span className="menu-item-copy">
                <strong>{caseData.truth_unlocked ? "View Case Truth" : "Submit Deduction"}</strong>
                <small>{caseData.truth_unlocked ? "Read unsealed mystery" : "Name killer & unlock replay"}</small>
              </span>
              <span className="menu-diamond-dot" />
            </button>
            <div className="menu-divider" />
            <button
              type="button"
              className={`menu-item ${povMode ? "active" : ""}`}
              onClick={() => {
                onTogglePov();
                setMenuOpen(false);
              }}
            >
              <span className="menu-item-copy">
                <strong>Camera View</strong>
                <small>{povMode ? "Return to isometric view" : "See through detective's eyes"}</small>
              </span>
              <span className="menu-count">{povMode ? "ISO" : "POV"}</span>
            </button>
            <button
              type="button"
              className="menu-item subtle"
              onClick={() => {
                setMenuOpen(false);
                onNewCase();
              }}
            >
              <span>New Mystery</span>
            </button>
          </div>
        )}
      </div>

      {/* Top-Center Scene Title + Always-Visible 1-Click Crime Scene Switcher */}
      {activeScene && (
        <div className="top-caption-bar">
          <div className="top-caption-title">
            {activeScene.id} · {activeScene.title.toUpperCase()}
          </div>
          <div className="top-caption-rule" />
          <div className="top-scene-tabs" role="tablist" aria-label="Switch crime scene">
            {caseData.scenes.map((sc) => (
              <button
                key={sc.id}
                type="button"
                role="tab"
                aria-selected={sc.id === activeSceneId}
                className={`top-scene-tab ${sc.id === activeSceneId ? "active" : ""}`}
                onClick={() => onSelectScene(sc.id)}
              >
                <span className="tab-letter">{sc.id}</span>
                <span className="tab-name">{SHORT_THEME_NAME[sc.island_theme] ?? sc.title}</span>
              </button>
            ))}
            <span className="top-tabs-sep" aria-hidden="true" />
            <button
              type="button"
              className={`top-quick-btn ${activeDrawer === "evidence" ? "active" : ""}`}
              onClick={() => onToggleDrawer("evidence")}
            >
              CLUES {clueCount > 0 ? `(${clueCount})` : ""}
            </button>
            <button
              type="button"
              className={`top-quick-btn ${activeDrawer === "interrogate" ? "active" : ""}`}
              onClick={() => onToggleDrawer("interrogate")}
            >
              SUSPECTS
            </button>
            <button
              type="button"
              className={`top-quick-btn solve ${activeDrawer === "deduction" ? "active" : ""}`}
              onClick={() => onToggleDrawer("deduction")}
            >
              {caseData.truth_unlocked ? "TRUTH" : "SOLVE"}
            </button>
            <span className="top-tabs-sep" aria-hidden="true" />
            <button
              type="button"
              className={`top-quick-btn pov ${povMode ? "active" : ""}`}
              aria-pressed={povMode}
              title={povMode ? "Switch back to Isometric view (V)" : "Switch to Detective POV (V)"}
              onClick={onTogglePov}
            >
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
                <circle cx="12" cy="12" r="2.6" />
              </svg>
              <span>{povMode ? "ISO" : "POV"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Top-Right Minimal Strain Micro-Diamonds & Mute */}
      <div className="top-right-hud">
        <div className="strain-row" title={`Mental Strain: ${caseData.strain_remaining}/${caseData.max_strain}`}>
          {Array.from({ length: caseData.max_strain }).map((_, i) => (
            <span
              key={i}
              className={`strain-pip ${i < caseData.strain_remaining ? "filled" : "spent"}`}
            />
          ))}
        </div>
        <button
          type="button"
          className={`hud-pov-btn ${povMode ? "active" : ""}`}
          aria-pressed={povMode}
          aria-label={povMode ? "Exit Detective POV and return to Isometric view" : "Enter Detective POV"}
          title={povMode ? "Isometric View (V)" : "Detective POV (V)"}
          onClick={onTogglePov}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7">
            <path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" />
            <circle cx="12" cy="12" r="2.8" />
          </svg>
          <span>{povMode ? "ISO" : "POV"}</span>
        </button>
        <button
          type="button"
          className="hud-icon-btn"
          aria-label={muted ? "Unmute audio" : "Mute audio"}
          onClick={onToggleMute}
        >
          {muted ? (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="white" strokeWidth="1.6">
              <path d="M11 5L6 9H3v6h3l5 4V5z" />
              <path d="M22 9l-6 6M16 9l6 6" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="white" strokeWidth="1.6">
              <path d="M11 5L6 9H3v6h3l5 4V5z" />
              <path d="M15.5 8.5a5 5 0 010 7M19 5a9 9 0 010 14" />
            </svg>
          )}
        </button>
      </div>
    </>
  );
}
