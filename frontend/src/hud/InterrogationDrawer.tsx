import { useState } from "react";
import type { ClientCase, SuspectId } from "../types/case";

interface InterrogationDrawerProps {
  open: boolean;
  caseData: ClientCase;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onAsk: (suspectId: SuspectId, question: string) => Promise<void>;
}

const QUICK_PROMPTS: Record<SuspectId, string[]> = {
  salesman: [
    "Why did you carry those route stubs?",
    "What happened right before your blackout?",
    "Did you hear anyone else near the glass?",
  ],
  insider: [
    "Where were you when the stub was placed?",
    "Why was the audit ledger altered?",
    "Explain how the door bolted from inside.",
  ],
};

export function InterrogationDrawer({
  open,
  caseData,
  busy,
  error,
  onClose,
  onAsk,
}: InterrogationDrawerProps) {
  const [activeId, setActiveId] = useState<SuspectId>("salesman");
  const [question, setQuestion] = useState("");

  if (!open) return null;

  const suspect = caseData.suspects.find((s) => s.id === activeId) ?? caseData.suspects[0];
  const portraitSrc =
    suspect.id === "salesman"
      ? "/assets/generated/portrait_salesman.webp"
      : "/assets/generated/portrait_insider.webp";
  const exhausted = suspect.turns_used >= suspect.max_turns;

  const submit = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy || exhausted) return;
    setQuestion("");
    await onAsk(suspect.id, trimmed.slice(0, 220));
  };

  return (
    <aside className="side-drawer glass-panel" aria-label="Suspect Interrogation">
      <div className="drawer-header">
        <div>
          <span className="drawer-eyebrow">LIVE INTERROGATION</span>
          <h2>{suspect.name}</h2>
        </div>
        <button type="button" className="drawer-close" onClick={onClose} aria-label="Close Interrogation">
          ✕
        </button>
      </div>

      {/* Suspect Switcher Tabs */}
      <div className="suspect-tabs">
        {caseData.suspects.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`suspect-tab ${s.id === activeId ? "active" : ""}`}
            onClick={() => setActiveId(s.id)}
          >
            <span>{s.name.split(" ")[0]}</span>
            <small>
              {s.turns_used}/{s.max_turns}
            </small>
          </button>
        ))}
      </div>

      <div className="drawer-body">
        {/* AI-generated clay-matte low-poly suspect portrait with gentle breathing motion */}
        <div className="portrait-card">
          <div className={`portrait-frame ${suspect.id}`}>
            <img src={portraitSrc} alt={`${suspect.name} portrait`} />
          </div>
          <div className="portrait-meta">
            <span className="badge">{suspect.role_label}</span>
            <p className="suspect-demeanor">{suspect.demeanor}</p>
            <p className="suspect-bio">{suspect.public_bio}</p>
          </div>
        </div>

        {/* Conversation Thread */}
        <div className="dialogue-thread">
          {suspect.history.length === 0 ? (
            <p className="empty-note">Ask up to {suspect.max_turns} pointed questions grounded in your pinned clues.</p>
          ) : (
            suspect.history.map((turn, idx) => (
              <div key={idx} className="dialogue-turn">
                <div className="bubble detective">
                  <small>YOU</small>
                  <p>{turn.question}</p>
                </div>
                <div className="bubble suspect">
                  <small>{suspect.name.toUpperCase()}</small>
                  <p>{turn.answer}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Quick Evidence Prompts */}
        {!exhausted && (
          <div className="quick-chips">
            {QUICK_PROMPTS[suspect.id].map((chip) => (
              <button key={chip} type="button" className="prompt-chip" disabled={busy} onClick={() => submit(chip)}>
                {chip}
              </button>
            ))}
          </div>
        )}

        {error && <p className="form-error">{error}</p>}
      </div>

      <form
        className="interrogate-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(question);
        }}
      >
        <input
          type="text"
          maxLength={220}
          disabled={busy || exhausted}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={exhausted ? "Question limit reached (6/6)" : "Ask a question (max 220 chars)..."}
        />
        <button type="submit" className="hud-outline-btn primary" disabled={busy || exhausted || !question.trim()}>
          {busy ? "..." : "ASK"}
        </button>
      </form>
    </aside>
  );
}
