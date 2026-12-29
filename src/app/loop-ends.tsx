import { exactClock } from "@/lib/clock";
import { nudgeHandle, type Handle, type Loop } from "@/lib/loop";

type LoopEndsProps = {
  loop: Loop;
  duration: number;
  onNudge: (handle: Handle, direction: "earlier" | "later") => void;
};

// Moves either end of the loop by a small step. It shows under the filmstrip while a loop is on.
export function LoopEnds(props: LoopEndsProps) {
  return (
    <div role="group" aria-label="Loop ends" className="flex h-11 shrink-0 items-stretch gap-1">
      <End name="Start" handle="start" {...props} />
      <End name="End" handle="end" {...props} />
    </div>
  );
}

type EndProps = LoopEndsProps & { name: string; handle: Handle };

function End({ name, handle, loop, duration, onNudge }: EndProps) {
  const nudge = (direction: "earlier" | "later", sign: string) => (
    <button
      type="button"
      aria-label={`${name} ${direction}`}
      aria-disabled={nudgeHandle(loop, handle, direction, duration)[handle] === loop[handle]}
      onClick={() => onNudge(handle, direction)}
      className="tool w-11 flex-none text-2xl -outline-offset-3 aria-disabled:text-ink/40"
    >
      {sign}
    </button>
  );

  return (
    <div className="flex min-w-0 flex-1 rounded-tile bg-panel">
      {nudge("earlier", "−")}
      <div className="pointer-events-none relative z-1 flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[0.8125rem] leading-none [font-stretch:88%]">
        <span>{name}</span>
        <span className="text-base leading-none font-bold short:text-[0.8125rem] tabular-nums">{exactClock(loop[handle])}</span>
      </div>
      {nudge("later", "+")}
    </div>
  );
}
