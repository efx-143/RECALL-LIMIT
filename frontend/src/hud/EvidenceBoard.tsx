import type { ClientCase } from "../types/case";

interface EvidenceBoardProps {
  open: boolean;
  caseData: ClientCase;
  onClose: () => void;
  onOpenInterrogate: () => void;
  onOpenDeduction: () => void;
}

export function EvidenceBoard({
  open,
  caseData,
  onClose,
  onOpenInterrogate,
  onOpenDeduction,
}: EvidenceBoardProps) {
  if (!open) return null;

  return (
    <aside className="side-drawer glass-panel" aria-label="Evidence Board">
      <div className="drawer-header">
        <div>
          <span className="drawer-eyebrow">EVIDENCE DOSSIER</span>
          <h2>{caseData.case_title}</h2>
        </div>
        <button type="button" className="drawer-close" onClick={onClose} aria-label="Close Evidence Board">
          ✕
        </button>
      </div>

      <div className="drawer-body">
        {/* AI-Generated Calling Card Motif Card */}
        <div className="evidence-hero-card">
          <img src="/assets/generated/card_calling_card.webp" alt="Calling card evidence motif" />
          <div className="evidence-hero-caption">
            <span className="badge crimson">CALLING CARD</span>
            <strong>{caseData.calling_card_motif}</strong>
            <p>{caseData.calling_card_summary}</p>
          </div>
        </div>

        {/* Scene Miniatures Overview */}
        <section className="evidence-section">
          <h3>Floating Crime Islands</h3>
          <div className="scene-cards-mini">
            {caseData.scenes.map((sc) => {
              const img =
                sc.island_theme === "watch_shop"
                  ? "/assets/generated/card_scene_a_shop.webp"
                  : sc.island_theme === "station_alley"
                    ? "/assets/generated/card_scene_b_alley.webp"
                    : "/assets/generated/card_scene_c_study.webp";
              return (
                <div key={sc.id} className="scene-mini-item">
                  <img src={img} alt={sc.title} />
                  <div>
                    <strong>
                      {sc.id} · {sc.title}
                    </strong>
                    <span>
                      Limit {sc.mental_limit_pct}% · {sc.victim_name}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Pinned Hotspots */}
        <section className="evidence-section">
          <h3>Pinned Observations ({caseData.pinned_hotspots.length})</h3>
          {caseData.pinned_hotspots.length === 0 ? (
            <p className="empty-note">Click glowing square floor pads on any island to pin clues.</p>
          ) : (
            caseData.pinned_hotspots.map((hs) => (
              <div key={`${hs.scene_id}-${hs.hotspot_id}`} className="clue-row">
                <span className="clue-scene-tag">{hs.scene_id}</span>
                <div>
                  <strong>{hs.label}</strong>
                  <p>{hs.observation}</p>
                </div>
              </div>
            ))
          )}
        </section>

        {/* Force Recall Flashes */}
        <section className="evidence-section">
          <h3>Memory Fragments ({caseData.revealed_flashes.length})</h3>
          {caseData.revealed_flashes.length === 0 ? (
            <p className="empty-note">Scrub into the crimson limit line and press the bottom-right diamond.</p>
          ) : (
            caseData.revealed_flashes.map((fl) => (
              <div key={fl.id} className="clue-row flash">
                <span className="clue-scene-tag crimson">{fl.scene_id}</span>
                <div>
                  <strong>
                    {fl.sensory_type.replace("_", " ")} {fl.is_overdrive ? "· OVERDRIVE" : ""}
                  </strong>
                  <p>{fl.text}</p>
                </div>
              </div>
            ))
          )}
        </section>
      </div>

      <div className="drawer-footer">
        <button type="button" className="hud-outline-btn" onClick={onOpenInterrogate}>
          INTERROGATE
        </button>
        <button type="button" className="hud-outline-btn primary" onClick={onOpenDeduction}>
          {caseData.truth_unlocked ? "FULL TRUTH" : "SUBMIT THEORY"}
        </button>
      </div>
    </aside>
  );
}
