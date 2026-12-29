import { exactClock } from "@/lib/clock";
import { nudgeHandle, type Handle, type Loop } from "@/lib/loop";

type LoopControlsProps = {
  loop: Loop | null;
  duration: number;
  onToggle: () => void;
  onNudge: (handle: Handle, direction: "earlier" | "later") => void;
};

// Turns the loop on and off, and moves either end by a small step. The hint and the steps share one
// space, so nothing jumps when the loop is turned on.
export function LoopControls({ loop, duration, onToggle, onNudge }: LoopControlsProps) {
  return (
    <div role="group" aria-label="Loop controls" className="flex h-14 items-center gap-2">
      <button
        type="button"
        aria-pressed={loop !== null}
        onClick={onToggle}
        className="control w-16 shrink-0 text-sm aria-pressed:bg-on aria-pressed:text-on-ink"
      >
        Loop
      </button>
      {loop ? (
        <>
          <End name="Start" handle="start" loop={loop} duration={duration} onNudge={onNudge} />
          <End name="End" handle="end" loop={loop} duration={duration} onNudge={onNudge} />
        </>
      ) : (
        <p className="flex-1 text-sm text-quiet">Tap Loop, then drag its ends around a move.</p>
      )}
    </div>
  );
}

type EndProps = Pick<LoopControlsProps, "duration" | "onNudge"> & { name: string; handle: Handle; loop: Loop };

function End({ name, handle, loop, duration, onNudge }: EndProps) {
  const nudge = (direction: "earlier" | "later", sign: string) => (
    <button
      type="button"
      aria-label={`${name} ${direction}`}
      aria-disabled={nudgeHandle(loop, handle, direction, duration)[handle] === loop[handle]}
      onClick={() => onNudge(handle, direction)}
      className="control w-11 min-w-0 text-2xl -outline-offset-3 aria-disabled:text-ink/40"
    >
      {sign}
    </button>
  );

  return (
    <div className="flex min-w-0 flex-1 bg-panel">
      {nudge("earlier", "−")}
      <div className="flex min-w-12 flex-1 flex-col items-center justify-center text-sm leading-tight">
        <span className="text-quiet">{name}</span>
        <span className="font-semibold tabular-nums">{exactClock(loop[handle])}</span>
      </div>
      {nudge("later", "+")}
    </div>
  );
}
