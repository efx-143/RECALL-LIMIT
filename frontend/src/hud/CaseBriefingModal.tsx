import type { ClientCase } from "../types/case";

interface CaseBriefingModalProps {
  open: boolean;
  caseData: ClientCase;
  onEnter: () => void;
}

/**
 * Concise 5-second story briefing shown when a case opens (and reopenable from menu).
 * Clearly explains what happened, who the 3 victims & 2 suspects are, and the goal.
 */
export function CaseBriefingModal({ open, caseData, onEnter }: CaseBriefingModalProps) {
  if (!open) return null;

  const sceneImg = (theme: string) =>
    theme === "watch_shop"
      ? "/assets/generated/card_scene_a_shop.webp"
      : theme === "station_alley"
        ? "/assets/generated/card_scene_b_alley.webp"
        : "/assets/generated/card_scene_c_study.webp";

  return (
    <div className="modal-backdrop briefing-backdrop" role="dialog" aria-modal="true" aria-label="Case Briefing">
      <div className="briefing-modal glass-panel">
        <div className="briefing-header">
          <div>
            <span className="drawer-eyebrow">CASE BRIEFING · {caseData.case_id.startsWith("demo-") ? "DEMO WALKTHROUGH" : "LIVE MYSTERY"}</span>
            <h2>{caseData.case_title}</h2>
          </div>
          <span className="badge crimson">3 MURDERS · 1 PATTERN</span>
        </div>

        <div className="briefing-body">
          {/* Plain-English story hook */}
          <section className="briefing-hook">
            <span className="briefing-kicker">WHAT HAPPENED</span>
            <p>
              Three people were murdered tonight across three locations—and each victim was left with the same calling card:{" "}
              <strong>{caseData.calling_card_motif}</strong>. Police think it&apos;s a random serial killer,{" "}
              <em>or</em> someone staged two decoy murders to hide one real target.
            </p>
          </section>

          {/* 3 Victims / Crime Islands */}
          <section>
            <span className="briefing-kicker">THE 3 VICTIMS &amp; CRIME SCENES</span>
            <div className="briefing-scenes-grid">
              {caseData.scenes.map((sc) => (
                <div key={sc.id} className="briefing-scene-card">
                  <img src={sceneImg(sc.island_theme)} alt={sc.title} />
                  <div className="briefing-scene-copy">
                    <div className="briefing-scene-top">
                      <span className="briefing-scene-id">{sc.id}</span>
                      <strong>{sc.victim_name}</strong>
                    </div>
                    <small>{sc.title} · Limit {sc.mental_limit_pct}%</small>
                    <p>{sc.victim_profile}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 2 Suspects */}
          <section>
            <span className="briefing-kicker">THE 2 SUSPECTS</span>
            <div className="briefing-suspects-grid">
              {caseData.suspects.map((s) => {
                const portrait =
                  s.id === "salesman"
                    ? "/assets/generated/portrait_salesman.webp"
                    : "/assets/generated/portrait_insider.webp";
                return (
                  <div key={s.id} className="briefing-suspect-card">
                    <img src={portrait} alt={s.name} />
                    <div>
                      <strong>{s.name}</strong>
                      <small>{s.role_label}</small>
                      <p>{s.public_bio}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Clear 1-line objective */}
          <div className="briefing-mission">
            <span>YOUR MISSION</span>
            <p>
              Rewind each scene with the white diamond (<strong>◇</strong>), break past the crimson{" "}
              <strong>Mental Limit</strong> using <strong>FORCE RECALL</strong>, question both suspects, and prove{" "}
              <strong>who the real killer is</strong> and <strong>why the other two died</strong>.
            </p>
          </div>
        </div>

        <div className="briefing-footer">
          <button type="button" className="hud-outline-btn primary briefing-enter-btn" onClick={onEnter}>
            ENTER CRIME SCENE →
          </button>
        </div>
      </div>
    </div>
  );
}
