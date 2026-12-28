const SLOWEST = 0.25;
const FULL = 1;
// Counted in twentieths, because adding 0.05 again and again drifts to numbers like 0.8500000000000001.
const STEPS_PER_UNIT = 20;

const step = (speed: number, by: 1 | -1) =>
  Math.min(FULL, Math.max(SLOWEST, (Math.round(speed * STEPS_PER_UNIT) + by) / STEPS_PER_UNIT));

type SpeedProps = {
  speed: number;
  onChange: (speed: number) => void;
};

// Slows the video down in small steps, and goes back to full speed in one tap. At either end the
// button stays focusable and does nothing, so a keyboard user doesn't lose their place.
export function Speed({ speed, onChange }: SpeedProps) {
  const button = "min-h-14 border border-line bg-panel font-semibold aria-disabled:opacity-40";

  return (
    <div role="group" aria-label="Speed controls" className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Slower"
        aria-disabled={speed === SLOWEST}
        onClick={() => onChange(step(speed, -1))}
        className={`${button} w-16 text-2xl`}
      >
        −
      </button>
      <output aria-label="Speed" className="flex-1 text-center text-2xl font-bold tabular-nums">
        {speed}×
      </output>
      <button
        type="button"
        aria-label="Faster"
        aria-disabled={speed === FULL}
        onClick={() => onChange(step(speed, 1))}
        className={`${button} w-16 text-2xl`}
      >
        +
      </button>
      <button
        type="button"
        aria-disabled={speed === FULL}
        onClick={() => onChange(FULL)}
        className={`${button} px-3 whitespace-nowrap`}
      >
        Full speed
      </button>
    </div>
  );
}
