"use client";

import { useEffect, useEffectEvent, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { clamp } from "@/lib/clamp";
import { exactClock } from "@/lib/clock";
import { moveHandle, moveLoop, type Handle, type Loop } from "@/lib/loop";

// Sizes in pixels. A handle can be grabbed over a wider area than its white bar shows. Most of that area
// lies outside the loop, so even a short loop keeps a middle to drag.
const GRAB_OUTSIDE = 28;
const GRAB_INSIDE = 16;
// A finger always moves a little during a tap, so a drag starts only after this much.
const DRAG_STARTS_AFTER = 5;
// This close to either side of the filmstrip, a drag scrolls it.
const EDGE = 36;
const FASTEST_SCROLL = 9;
// The same small step as the buttons, and a bigger one for the Page Up and Page Down keys.
const STEP = 0.1;
const BIG_STEP = 1;

type Part = Handle | "whole";

type Drag = {
  part: Part;
  finger: number;
  startedAt: number;
  x: number;
  // Null until the finger has moved enough. From then on: how far the finger is from the moment it moves, the
  // loop so far, the moment the video was last asked to show, and whether to carry on playing afterwards.
  moving: { offset: number; loop: Loop; shown: number | null; wasPlaying: boolean } | null;
};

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
  const drag = useRef<Drag | null>(null);
  const justDragged = useRef(false);

  const move = (from: Loop, part: Part, to: number) =>
    part === "whole" ? moveLoop(from, to, duration) : moveHandle(from, part, to, duration);

  const momentUnder = (x: number) => {
    const element = scroller.current!;
    return momentAt(x - element.getBoundingClientRect().left + element.scrollLeft);
  };

  const followFinger = ({ part, x, moving }: Drag) => {
    if (!moving) return;
    moving.loop = move(moving.loop, part, momentUnder(x) - moving.offset);
    onChange(moving.loop);
  };

  const onPointerDown = (part: Part) => (event: PointerEvent<HTMLDivElement>) => {
    justDragged.current = false;
    if (drag.current || event.button !== 0) return;
    // Keeps the drag going when the finger slides off the handle.
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { part, finger: event.pointerId, startedAt: event.clientX, x: event.clientX, moving: null };
  };

  const onPointerMove = (event: PointerEvent) => {
    const now = drag.current;
    if (now?.finger !== event.pointerId) return;
    now.x = event.clientX;
    if (!now.moving) {
      if (Math.abs(now.x - now.startedAt) < DRAG_STARTS_AFTER) return;
      const element = video.current;
      const offset = momentUnder(now.x) - momentOf(loop, now.part);
      now.moving = { offset, loop, shown: null, wasPlaying: !!element && !element.paused };
      element?.pause();
    }
    followFinger(now);
  };

  const letGo = () => {
    const moving = drag.current?.moving;
    drag.current = null;
    const element = video.current;
    if (!moving || !element) return;
    justDragged.current = true;
    element.currentTime = moving.loop.start;
    if (moving.wasPlaying) element.play().catch(() => {});
  };

  const onPointerEnd = (event: PointerEvent) => {
    if (drag.current?.finger === event.pointerId) letGo();
  };

  // While a drag is on, the filmstrip scrolls when the finger is near its side, and the video shows the
  // moment being chosen. The next moment is asked for only once the last one shows, because a phone can't
  // keep up with every move of a finger.
  const onFrame = useEffectEvent(() => {
    const now = drag.current;
    const element = video.current;
    const strip = scroller.current;
    if (!now?.moving || !element || !strip) return;

    const { left, right } = strip.getBoundingClientRect();
    const pastLeft = now.x < now.startedAt ? Math.max(0, left + EDGE - now.x) : 0;
    const pastRight = now.x > now.startedAt ? Math.max(0, now.x - (right - EDGE)) : 0;
    const before = strip.scrollLeft;
    strip.scrollLeft += clamp((pastRight - pastLeft) / 4, -FASTEST_SCROLL, FASTEST_SCROLL);
    if (strip.scrollLeft !== before) followFinger(now);

    const chosen = momentOf(now.moving.loop, now.part);
    if (!element.seeking && now.moving.shown !== chosen) {
      now.moving.shown = chosen;
      element.currentTime = chosen;
    }
  });

  // A second finger means a pinch, so the drag stops where it is.
  const onTouchStart = useEffectEvent((event: TouchEvent) => {
    if (event.touches.length > 1) letGo();
  });

  useEffect(() => {
    let frame = requestAnimationFrame(function draw() {
      onFrame();
      frame = requestAnimationFrame(draw);
    });
    const strip = scroller.current;
    const handle = (event: TouchEvent) => onTouchStart(event);
    strip?.addEventListener("touchstart", handle);
    return () => {
      cancelAnimationFrame(frame);
      strip?.removeEventListener("touchstart", handle);
    };
  }, [scroller]);

  // Brings a new loop into view, with a little space before it.
  const showWhole = useEffectEvent(() => {
    const strip = scroller.current;
    if (!strip) return;
    const from = xOf(loop.start) - GRAB_OUTSIDE;
    const to = xOf(loop.end) + GRAB_OUTSIDE;
    if (from < strip.scrollLeft || to > strip.scrollLeft + strip.clientWidth) {
      strip.scrollLeft = Math.min(from, (from + to - strip.clientWidth) / 2);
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
    onPointerDown: onPointerDown(part),
    onPointerMove,
    onPointerUp: onPointerEnd,
    onPointerCancel: onPointerEnd,
    onKeyDown: onKeyDown(part),
  });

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
        // A tap on the loop still jumps to that moment. The end of a drag isn't a tap.
        onClick={(event) => justDragged.current && event.stopPropagation()}
      />
      <div
        {...slider("start", "Loop start")}
        className={`${part} cursor-ew-resize`}
        style={{ left: start - GRAB_OUTSIDE, width: GRAB_OUTSIDE + inside }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={`${bar} rounded-l-[7px]`} style={{ right: inside }}>
          <div className={grip} />
        </div>
      </div>
      <div
        {...slider("end", "Loop end")}
        className={`${part} cursor-ew-resize`}
        style={{ left: end - inside, width: GRAB_OUTSIDE + inside }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className={`${bar} rounded-r-[7px]`} style={{ left: inside }}>
          <div className={grip} />
        </div>
      </div>
    </>
  );
}
