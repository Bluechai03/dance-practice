import { TRAINER } from "./crew";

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

const MARKS = [0.25, 0.5, 0.75, 1];
const across = (speed: number) => `${((speed - SLOWEST) / (FULL - SLOWEST)) * 100}%`;

// Slows the video down: slide the trainer along the line, or use the buttons for small steps. At either end
// a button stays focusable and does nothing, so a keyboard user doesn't lose their place.
export function Speed({ speed, onChange }: SpeedProps) {
  const button = "control shrink-0 aria-disabled:text-ink/40";

  return (
    <div role="group" aria-label="Speed controls" className="flex items-stretch gap-1">
      <button
        type="button"
        aria-label="Slower"
        aria-disabled={speed === SLOWEST}
        onClick={() => onChange(step(speed, -1))}
        className={`${button} w-11 text-2xl`}
      >
        −
      </button>
      <div className="relative min-w-0 flex-1 bg-panel has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-focus">
        <div className="absolute inset-x-5 top-5.5 h-1 bg-ink">
          {MARKS.map((mark) => (
            <span key={mark} className="absolute top-0 -ml-0.5 h-2 w-1 bg-ink" style={{ left: across(mark) }} />
          ))}
          <svg viewBox="-13 -13 40 25" aria-hidden="true" className="absolute bottom-0.5 h-6 w-10 -translate-x-1/2" style={{ left: across(speed) }}>
            <path d={TRAINER} className="fill-ink stroke-page" strokeWidth="3" />
            <path d="M-8 6h30" className="stroke-action" strokeWidth="5" />
          </svg>
        </div>
        <output aria-label="Speed" className="shout absolute inset-x-0 bottom-0.5 text-center text-xl tabular-nums">
          {speed}×
        </output>
        <input
          type="range"
          aria-label="Slide to change the speed"
          min={SLOWEST}
          max={FULL}
          step={1 / STEPS_PER_UNIT}
          value={speed}
          onChange={(event) => onChange(Math.round(event.target.valueAsNumber * STEPS_PER_UNIT) / STEPS_PER_UNIT)}
          className="speed-line absolute inset-0 size-full cursor-ew-resize opacity-0"
        />
      </div>
      <button
        type="button"
        aria-label="Faster"
        aria-disabled={speed === FULL}
        onClick={() => onChange(step(speed, 1))}
        className={`${button} w-11 text-2xl`}
      >
        +
      </button>
      <button
        type="button"
        aria-disabled={speed === FULL}
        onClick={() => onChange(FULL)}
        className={`${button} w-14 text-sm leading-tight`}
      >
        Full speed
      </button>
    </div>
  );
}
