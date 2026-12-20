import { useState } from "react";
import type { ClientCase, VerdictResponse } from "../types/case";

interface DeductionModalProps {
  open: boolean;
  caseData: ClientCase;
  verdict: VerdictResponse | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (payload: {
    mastermind: string;
    other_victims_reason: string;
    scapegoat_role: string;
    reveal_truth?: boolean;
  }) => Promise<void>;
  onStartTruthReplay: () => void;
}

export function DeductionModal({
  open,
  caseData,
  verdict,
  busy,
  error,
  onClose,
  onSubmit,
  onStartTruthReplay,
}: DeductionModalProps) {
  const [mastermind, setMastermind] = useState("");
  const [decoyReason, setDecoyReason] = useState("");
  const [scapegoatRole, setScapegoatRole] = useState("");

  if (!open) return null;

  const canSubmit = Boolean(mastermind.trim() && decoyReason.trim() && scapegoatRole.trim()) && !busy;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Submit Final Deduction">
      <div className="deduction-modal glass-panel">
        <div className="drawer-header">
          <div>
            <span className="drawer-eyebrow">
              {caseData.truth_unlocked ? "UNSEALED RECORD" : "OPEN-ENDED DEDUCTION"}
            </span>
            <h2>{caseData.truth_unlocked ? "Full Case Truth" : "Close the Case"}</h2>
          </div>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Close Deduction">
            ✕
          </button>
        </div>

        {verdict || caseData.truth_unlocked ? (
          <div className="verdict-panel">
            <div className="verdict-stamp-row">
              <span
                className={`verdict-stamp ${
                  (verdict?.verdict ?? caseData.last_verdict) === "CASE CLOSED"
                    ? "closed"
                    : (verdict?.verdict ?? caseData.last_verdict) === "PARTIAL TRUTH"
                      ? "partial"
                      : "cold"
                }`}
              >
                {verdict?.verdict ?? caseData.last_verdict ?? "CASE UNSEALED"}
              </span>
              <span className="verdict-score">{verdict?.score ?? caseData.last_score ?? 0} / 100</span>
            </div>

            {verdict && <p className="verdict-critique">{verdict.critique}</p>}

            {caseData.truth_overview && (
              <div className="truth-breakdown">
                <div>
                  <small>TRUE TARGET</small>
                  <strong>Scene {caseData.truth_overview.true_target_scene}</strong>
                </div>
                <div>
                  <small>MASTERMIND</small>
                  <strong>{caseData.truth_overview.mastermind_name}</strong>
                </div>
                <p>{caseData.truth_overview.hidden_truth}</p>
                <p className="muted">{caseData.truth_overview.decoy_rationale}</p>
                <p className="muted">{caseData.truth_overview.scapegoat_true_role}</p>
              </div>
            )}

            {verdict && !caseData.truth_overview && (
              <div className="truth-breakdown">
                <p>
                  <strong>Mastermind:</strong> {verdict.part_feedback.mastermind_feedback}
                </p>
                <p>
                  <strong>Decoys:</strong> {verdict.part_feedback.decoy_feedback}
                </p>
                <p>
                  <strong>Scapegoat:</strong> {verdict.part_feedback.scapegoat_feedback}
                </p>
              </div>
            )}

            <div className="modal-actions">
              {caseData.truth_unlocked ? (
                <button type="button" className="hud-outline-btn primary" onClick={onStartTruthReplay}>
                  ▷ WATCH 0–100% TRUTH REPLAY
                </button>
              ) : (
                <>
                  <button type="button" className="hud-outline-btn" onClick={onClose}>
                    KEEP INVESTIGATING
                  </button>
                  <button
                    type="button"
                    className="hud-outline-btn primary"
                    disabled={busy}
                    onClick={() =>
                      void onSubmit({
                        mastermind: "",
                        other_victims_reason: "",
                        scapegoat_role: "",
                        reveal_truth: true,
                      })
                    }
                  >
                    REVEAL FULL TRUTH
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <form
            className="deduction-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!canSubmit) return;
              void onSubmit({ mastermind, other_victims_reason: decoyReason, scapegoat_role: scapegoatRole });
            }}
          >
            <p className="deduction-intro">
              No multiple choice. Type your own theory based on the three islands, recalled fragments, and interviews.
            </p>
            <label>
              <span>1. Who is the real mastermind?</span>
              <textarea
                rows={2}
                maxLength={400}
                value={mastermind}
                onChange={(e) => setMastermind(e.target.value)}
                placeholder="Name the suspect and explain their tie to the real target..."
              />
            </label>
            <label>
              <span>2. Why were the other two victims killed?</span>
              <textarea
                rows={2}
                maxLength={500}
                value={decoyReason}
                onChange={(e) => setDecoyReason(e.target.value)}
                placeholder="What purpose did the calling cards and extra deaths serve?"
              />
            </label>
            <label>
              <span>3. What was the scapegoat's true role?</span>
              <textarea
                rows={2}
                maxLength={400}
                value={scapegoatRole}
                onChange={(e) => setScapegoatRole(e.target.value)}
                placeholder="Explain the salesman's blackouts and the planted calling cards..."
              />
            </label>

            {error && <p className="form-error">{error}</p>}

            <div className="modal-actions">
              <button
                type="button"
                className="hud-outline-btn"
                disabled={busy}
                onClick={() =>
                  void onSubmit({
                    mastermind: "",
                    other_victims_reason: "",
                    scapegoat_role: "",
                    reveal_truth: true,
                  })
                }
              >
                SHATTER &amp; REVEAL
              </button>
              <button type="submit" className="hud-outline-btn primary" disabled={!canSubmit}>
                {busy ? "GRADING..." : "EVALUATE THEORY"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
