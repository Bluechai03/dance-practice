import type { ComponentProps, RefObject } from "react";
import { SlidersIcon } from "./icons";
import { Tool } from "./tool";

const SLOWEST = 0.25;
const FULL = 1;
// Counted in twentieths, because adding 0.05 again and again drifts to numbers like 0.8500000000000001.
const STEPS_PER_UNIT = 20;
// The speeds that are one tap away.
const QUICK = [1, 0.75, 0.5];

const step = (speed: number, by: 1 | -1) =>
  Math.min(FULL, Math.max(SLOWEST, (Math.round(speed * STEPS_PER_UNIT) + by) / STEPS_PER_UNIT));

type QuickSpeedsProps = Omit<ComponentProps<"div">, "onChange"> & {
  speed: number;
  onChange: (speed: number) => void;
  exactOpen: boolean;
  exactButton: RefObject<HTMLButtonElement | null>;
  onExact: () => void;
};

// The usual speeds, and a button for any other one. That button shows the speed when it isn't a usual one, so
// the current speed can always be read.
export function QuickSpeeds({ speed, onChange, exactOpen, exactButton, onExact, ...group }: QuickSpeedsProps) {
  const usual = QUICK.includes(speed);
  return (
    <div role="group" aria-label="Speed" className="tool-group flex-4 block-tools:flex-none" {...group}>
      {QUICK.map((quick) => (
        <button
          key={quick}
          type="button"
          aria-pressed={speed === quick}
          onClick={() => onChange(quick)}
          className="tool shout text-lg aria-pressed:bg-on aria-pressed:text-on-ink"
        >
          {quick}×
        </button>
      ))}
      <Tool
        ref={exactButton}
        icon={<SlidersIcon />}
        label={usual ? "Exact" : `${speed}×`}
        aria-label={usual ? "Exact speed" : `Exact speed, ${speed}×`}
        title="Choose an exact speed"
        aria-expanded={exactOpen}
        onClick={onExact}
        className={usual ? "aria-expanded:bg-panel" : "bg-on text-on-ink"}
      />
    </div>
  );
}

type ExactSpeedProps = {
  speed: number;
  onChange: (speed: number) => void;
  onClose: () => void;
};

const MARKS = [0.25, 0.5, 0.75, 1];
const across = (speed: number) => `${((speed - SLOWEST) / (FULL - SLOWEST)) * 100}%`;

// Any speed: slide the fader along the line, or use the buttons for small steps. It takes the filmstrip's
// place while it's open, so it never covers the video. At either end a button stays focusable and does
// nothing, so a keyboard user doesn't lose their place.
export function ExactSpeed({ speed, onChange, onClose }: ExactSpeedProps) {
  const button = "tool max-h-none flex-none -outline-offset-3 aria-disabled:text-ink/40";

  return (
    <div
      role="group"
      aria-label="Exact speed"
      className="absolute inset-0 z-2 flex items-stretch gap-1.5 bg-page p-1.5"
      onKeyDown={(event) => event.key === "Escape" && onClose()}
    >
      <button
        type="button"
        aria-label="Slower"
        aria-disabled={speed === SLOWEST}
        onClick={() => onChange(step(speed, -1))}
        className={`${button} w-11 text-2xl`}
      >
        −
      </button>
      <div className="relative min-w-0 flex-1 has-focus-visible:outline-3 has-focus-visible:-outline-offset-3 has-focus-visible:outline-focus">
        <div className="absolute inset-x-5 top-1/2 h-1 rounded-full bg-ink">
          {MARKS.map((mark) => (
            <span key={mark} className="absolute top-0 -ml-0.5 h-2 w-1 bg-ink" style={{ left: across(mark) }} />
          ))}
          <span
            className="absolute -top-3 h-6 w-3.5 rounded-[5px] -translate-x-1/2 border-x-5 border-ink bg-action"
            style={{ left: across(speed) }}
          />
        </div>
        <output
          aria-label="Current speed"
          className="shout absolute inset-x-0 bottom-[calc(50%+0.875rem)] text-center text-2xl tabular-nums"
        >
          {speed}×
        </output>
        <input
          type="range"
          autoFocus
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
      <button type="button" onClick={onClose} className={`${button} w-16 rounded-tile bg-panel text-sm`}>
        Done
      </button>
    </div>
  );
}
