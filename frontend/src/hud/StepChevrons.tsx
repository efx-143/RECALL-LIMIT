interface StepChevronsProps {
  onPrev: () => void;
  onNext: () => void;
}

/**
 * Translucent edge circular/diamond double-chevron steppers (Image 5 homage).
 */
export function StepChevrons({ onPrev, onNext }: StepChevronsProps) {
  return (
    <>
      <button
        type="button"
        className="edge-chevron left"
        aria-label="Step to previous timeline event"
        onClick={onPrev}
      >
        <span className="edge-chevron-frame" />
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="white" strokeWidth="1.8">
          <path d="M13 7l-5 5 5 5" />
          <path d="M18 7l-5 5 5 5" />
        </svg>
      </button>
      <button
        type="button"
        className="edge-chevron right"
        aria-label="Step to next timeline event"
        onClick={onNext}
      >
        <span className="edge-chevron-frame" />
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="white" strokeWidth="1.8">
          <path d="M11 7l5 5-5 5" />
          <path d="M6 7l5 5-5 5" />
        </svg>
      </button>
    </>
  );
}
