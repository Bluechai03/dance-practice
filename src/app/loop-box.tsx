"use client";

import { useEffect, useEffectEvent, useRef, type KeyboardEvent, type MouseEvent, type RefObject } from "react";
import { exactClock } from "@/lib/clock";
import { moveHandle, moveLoop, type Handle, type Loop } from "@/lib/loop";
import { useStripDrag } from "./use-strip-drag";

// Sizes in pixels. A handle can be grabbed over a wider area than its white bar shows. Most of that area
// lies outside the loop, so even a short loop keeps a middle to drag.
const GRAB_OUTSIDE = 28;
const GRAB_INSIDE = 16;
// The same small step as the buttons, and a bigger one for the Page Up and Page Down keys.
const STEP = 0.1;
const BIG_STEP = 1;

type Part = Handle | "whole";

// The moment that a part is at: its own end, or the start for the whole loop.
const momentOf = (loop: Loop, part: Part) => (part === "end" ? loop.end : loop.start);

type LoopBoxProps = {
  video: RefObject<HTMLVideoElement | null>;
  scroller: RefObject<HTMLDivElement | null>;
  loop: Loop;
  duration: number;
  xOf: (moment: number) => number;
  momentAt: (x: number) => number;
  onChange: (loop: Loop) => void;
};

// The box around the part that repeats: drag either handle to change it, or the middle to move all of it.
// Where it may go is decided by the loop rules in lib/loop.ts.
export function LoopBox({ video, scroller, loop, duration, xOf, momentAt, onChange }: LoopBoxProps) {
  // The loop as the finger has it, which can be a moment ahead of the one on the screen.
  const dragged = useRef(loop);

  const move = (from: Loop, part: Part, to: number) =>
    part === "whole" ? moveLoop(from, to, duration) : moveHandle(from, part, to, duration);

  const { handlers, justDragged } = useStripDrag<Part>({
    video,
    scroller,
    momentAt,
    onStart: (part) => {
      dragged.current = loop;
      return momentOf(loop, part);
    },
    onMove: (part, to) => {
      dragged.current = move(dragged.current, part, to);
      onChange(dragged.current);
      return momentOf(dragged.current, part);
    },
    onEnd: () => dragged.current.start,
  });

  // Brings a new loop into view, with a little space before it.
  const showWhole = useEffectEvent(() => {
    const strip = scroller.current;
    if (!strip) return;
    const from = xOf(loop.start) - GRAB_OUTSIDE;
    const to = xOf(loop.end) + GRAB_OUTSIDE;
    if (from < strip.scrollLeft || to > strip.scrollLeft + strip.clientWidth) {
      strip.scrollTo({ left: Math.min(from, (from + to - strip.clientWidth) / 2) });
    }
  });
  useEffect(() => showWhole(), []);

  const onKeyDown = (part: Part) => (event: KeyboardEvent) => {
    const now = momentOf(loop, part);
    const to = {
      ArrowRight: now + STEP,
      ArrowUp: now + STEP,
      ArrowLeft: now - STEP,
      ArrowDown: now - STEP,
      PageUp: now + BIG_STEP,
      PageDown: now - BIG_STEP,
      Home: 0,
      End: duration,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const moved = move(loop, part, to);
    onChange(moved);
    if (video.current?.paused) video.current.currentTime = momentOf(moved, part);
  };

  // What the three parts have in common. The limits are asked from the loop rules, by moving as far as possible.
  const slider = (part: Part, label: string) => ({
    role: "slider",
    tabIndex: 0,
    "aria-label": label,
    "aria-valuemin": momentOf(move(loop, part, 0), part),
    "aria-valuemax": momentOf(move(loop, part, duration), part),
    "aria-valuenow": momentOf(loop, part),
    "aria-valuetext":
      part === "whole" ? `${exactClock(loop.start)} to ${exactClock(loop.end)}` : exactClock(momentOf(loop, part)),
    ...handlers(part),
    onKeyDown: onKeyDown(part),
  });

  // A tap still jumps to that moment, also beside the loop, where a handle can be grabbed but doesn't show. The end
  // of a drag isn't a tap.
  const ignoreEndOfDrag = (event: MouseEvent) => {
    if (justDragged.current) event.stopPropagation();
  };

  const start = xOf(loop.start);
  const end = xOf(loop.end);
  const inside = Math.min(GRAB_INSIDE, (end - start) / 4);
  const part = "absolute inset-y-0 touch-none -outline-offset-3 [-webkit-touch-callout:none]";
  const bar = "absolute inset-y-0 w-3.5 bg-loop";
  const grip = "absolute inset-y-1/4 left-1.5 w-0.5 bg-on-ink";

  return (
    <>
      <div className="pointer-events-none absolute inset-y-0 left-0 bg-page/65" style={{ width: start }} />
      <div className="pointer-events-none absolute inset-y-0 right-0 bg-page/65" style={{ left: end }} />
      <div
        {...slider("whole", "Whole loop")}
        data-testid="loop-box"
        className={`${part} cursor-grab border-y-4 border-loop`}
        style={{ left: start, width: end - start }}
        onClick={ignoreEndOfDrag}
      />
      <div
        {...slider("start", "Loop start")}
        className={`${part} z-2 cursor-ew-resize`}
        style={{ left: start - GRAB_OUTSIDE, width: GRAB_OUTSIDE + inside }}
        onClick={ignoreEndOfDrag}
      >
        <div className={`${bar} rounded-l-[7px]`} style={{ right: inside }}>
          <div className={grip} />
        </div>
      </div>
      <div
        {...slider("end", "Loop end")}
        className={`${part} z-2 cursor-ew-resize`}
        style={{ left: end - inside, width: GRAB_OUTSIDE + inside }}
        onClick={ignoreEndOfDrag}
      >
        <div className={`${bar} rounded-r-[7px]`} style={{ left: inside }}>
          <div className={grip} />
        </div>
      </div>
    </>
  );
}
