interface ForceRecallDiamondProps {
  atLimit: boolean;
  truthUnlocked: boolean;
  overdriveMode: boolean;
  busy: boolean;
  onTrigger: () => void;
}

/**
 * Bottom-right hollow rotated white diamond housing a rotating geometric polyhedron
 * (direct visual homage to Image 5), repurposed as FORCE RECALL trigger.
 */
export function ForceRecallDiamond({
  atLimit,
  truthUnlocked,
  overdriveMode,
  busy,
  onTrigger,
}: ForceRecallDiamondProps) {
  return (
    <div className="force-recall-wrap">
      {atLimit && !truthUnlocked && (
        <span className={`force-recall-tag ${overdriveMode ? "overdrive" : ""}`}>
          {overdriveMode ? "OVERDRIVE" : "FORCE RECALL"}
        </span>
      )}
      <button
        type="button"
        className={`force-recall-btn ${atLimit && !truthUnlocked ? "pulsing" : ""} ${overdriveMode ? "overdrive" : ""}`}
        aria-label={overdriveMode ? "Trigger Emergency Overdrive Recall" : "Force Recall past Mental Limit"}
        disabled={busy || truthUnlocked}
        onClick={onTrigger}
      >
        <span className="fr-diamond-outer" />
        <span className="fr-diamond-inner" />
        <span className="fr-corner-node" />
        {/* Rotating wireframe icosahedron / polyhedron vector */}
        <svg className="fr-polyhedron" viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.6">
          <polygon points="32,8 53,20 53,44 32,56 11,44 11,20" />
          <polygon points="32,16 45,39 19,39" />
          <line x1="32" y1="8" x2="32" y2="16" />
          <line x1="53" y1="20" x2="45" y2="39" />
          <line x1="11" y1="20" x2="19" y2="39" />
          <line x1="32" y1="56" x2="45" y2="39" />
          <line x1="32" y1="56" x2="19" y2="39" />
          <line x1="32" y1="16" x2="53" y2="20" />
          <line x1="32" y1="16" x2="11" y2="20" />
        </svg>
      </button>
    </div>
  );
}
