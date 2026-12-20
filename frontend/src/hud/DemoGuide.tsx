import { useEffect, useState } from "react";

interface DemoGuideProps {
  limit: number;
  atLimit: boolean;
  pinnedCount: number;
  flashCount: number;
  visitedOtherScene: boolean;
  interrogationTurns: number;
  truthUnlocked: boolean;
  onSkip: () => void;
  onPlayLive: () => void;
}

interface GuideStep {
  label: string;
  body: string;
}

const STEPS: GuideStep[] = [
  {
    label: "1 / 7 · REWIND TIME",
    body: "Drag the white diamond (◇) left or press ← until you hit the crimson LIMIT 64% barrier.",
  },
  {
    label: "2 / 7 · PIN A CLUE",
    body: "Click a glowing square floor pad on the island to pin physical evidence to your board.",
  },
  {
    label: "3 / 7 · FORCE RECALL",
    body: "Press the pulsing bottom-right diamond (or F) to shatter past the limit and grab a memory fragment.",
  },
  {
    label: "4 / 7 · SWITCH ISLANDS",
    body: "Open the top-left diamond menu (or press 2 / 3) to inspect the Station Alley (47%) and Glass Study (30%).",
  },
  {
    label: "5 / 7 · INTERROGATE",
    body: "Open the top-left diamond → Interrogate Suspects and question Tomas Vane or Martin Solen.",
  },
  {
    label: "6 / 7 · DEDUCTION",
    body: "Open the menu → Submit Deduction. Hint: Martin Solen staged decoys to frame Tomas—or click SHATTER & REVEAL.",
  },
  {
    label: "7 / 7 · TRUTH REPLAY",
    body: "Mental Limit shattered! Press Play (▷) to watch the unredacted 0% → 100% crime across all 3 islands.",
  },
];

export function DemoGuide({
  limit,
  atLimit,
  pinnedCount,
  flashCount,
  visitedOtherScene,
  interrogationTurns,
  truthUnlocked,
  onSkip,
  onPlayLive,
}: DemoGuideProps) {
  const [step, setStep] = useState(0);

  // Auto-advance naturally as the player tries each mechanic
  useEffect(() => {
    setStep((curr) => {
      if (truthUnlocked && curr < 6) return 6;
      if (curr === 0 && atLimit) return 1;
      if (curr === 1 && pinnedCount >= 1) return 2;
      if (curr === 2 && flashCount >= 1) return 3;
      if (curr === 3 && visitedOtherScene) return 4;
      if (curr === 4 && interrogationTurns >= 1) return 5;
      return curr;
    });
  }, [atLimit, pinnedCount, flashCount, visitedOtherScene, interrogationTurns, truthUnlocked]);

  const info = STEPS[step];
  const body =
    step === 0
      ? `Drag the white diamond (◇) left or press ← until you hit the crimson LIMIT ${limit}% barrier.`
      : info.body;
  const isLast = step === STEPS.length - 1;

  return (
    <div className="demo-guide-bar glass-panel" role="status" aria-live="polite">
      <div className="demo-guide-head">
        <span className="demo-guide-step">{info.label}</span>
        <div className="demo-guide-dots" aria-hidden="true">
          {STEPS.map((_, idx) => (
            <span key={idx} className={`demo-dot ${idx === step ? "active" : idx < step ? "done" : ""}`} />
          ))}
        </div>
      </div>
      <p className="demo-guide-text">{body}</p>
      <div className="demo-guide-actions">
        <button type="button" className="demo-link-btn" onClick={onSkip}>
          {isLast ? "DISMISS" : "SKIP GUIDE"}
        </button>
        {isLast ? (
          <button type="button" className="demo-link-btn accent" onClick={onPlayLive}>
            PLAY LIVE GEMINI CASE
          </button>
        ) : (
          <button type="button" className="demo-link-btn accent" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
            NEXT →
          </button>
        )}
      </div>
    </div>
  );
}
