import { useEffect, useEffectEvent, useRef, type PointerEvent, type RefObject } from "react";
import { clamp } from "@/lib/clamp";

// Sizes in pixels. A finger always moves a little during a tap, so a drag starts only after this much.
const DRAG_STARTS_AFTER = 5;
// This close to either side of the filmstrip, a drag scrolls it.
const EDGE = 36;
const FASTEST_SCROLL = 9;

type Drag<Part> = {
  part: Part;
  finger: number;
  startedAt: number;
  x: number;
  // Null until the finger has moved enough. From then on: how far from its moment the finger grabbed it, the
  // moment chosen so far, the one the video was last asked to show, and whether to carry on playing afterwards.
  moving: { offset: number; chosen: number; shown: number | null; wasPlaying: boolean } | null;
};

type StripDragOptions<Part> = {
  video: RefObject<HTMLVideoElement | null>;
  scroller: RefObject<HTMLDivElement | null>;
  // The moment of the video at this many pixels from the filmstrip's left edge.
  momentAt: (x: number) => number;
  // Gives the moment that this part is at when its drag starts.
  onStart: (part: Part) => number;
  // Moves the part to a moment, or as close as it may go, and gives back where it went.
  onMove: (part: Part, to: number) => number;
  // Gives the moment that the video goes to once the finger is lifted.
  onEnd: (part: Part) => number;
};

// Drags something along the filmstrip with one finger, while the video shows the moment being chosen.
export function useStripDrag<Part>({ video, scroller, momentAt, onStart, onMove, onEnd }: StripDragOptions<Part>) {
  const drag = useRef<Drag<Part> | null>(null);
  const justDragged = useRef(false);

  const momentUnder = (x: number) => {
    const element = scroller.current!;
    return momentAt(x - element.getBoundingClientRect().left + element.scrollLeft);
  };

  const followFinger = ({ part, x, moving }: Drag<Part>) => {
    if (moving) moving.chosen = onMove(part, momentUnder(x) - moving.offset);
  };

  const letGo = () => {
    const now = drag.current;
    drag.current = null;
    if (!now?.moving) return;
    justDragged.current = true;
    const to = onEnd(now.part);
    const element = video.current;
    if (!element) return;
    element.currentTime = to;
    // Playing from the very end would start the video over.
    if (now.moving.wasPlaying && to < element.duration) element.play().catch(() => {});
  };

  const onPointerDown = (part: Part) => (event: PointerEvent<HTMLElement>) => {
    // A second finger doesn't take over a drag. A new first finger means the last one has gone, unnoticed.
    if (event.button !== 0 || (drag.current && !event.isPrimary)) return;
    letGo();
    justDragged.current = false;
    // Keeps the drag going when the finger slides off.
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
      const wasPlaying = !!element && !element.paused;
      element?.pause();
      const chosen = onStart(now.part);
      now.moving = { offset: momentUnder(now.startedAt) - chosen, chosen, shown: null, wasPlaying };
    }
    followFinger(now);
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

    // A drag pauses the video, so if it plays, the drag is over, even if nobody said so.
    if (!element.paused) {
      drag.current = null;
      onEnd(now.part);
      return;
    }

    const { left, right } = strip.getBoundingClientRect();
    const pastLeft = now.x < now.startedAt ? Math.max(0, left + EDGE - now.x) : 0;
    const pastRight = now.x > now.startedAt ? Math.max(0, now.x - (right - EDGE)) : 0;
    const before = strip.scrollLeft;
    strip.scrollLeft += clamp((pastRight - pastLeft) / 4, -FASTEST_SCROLL, FASTEST_SCROLL);
    if (strip.scrollLeft !== before) followFinger(now);

    const { chosen, shown } = now.moving;
    if (!element.seeking && shown !== chosen) {
      now.moving.shown = chosen;
      element.currentTime = chosen;
    }
  });

  // A second finger means a pinch, so the drag stops where it is. It also stops once no finger is left, because
  // a phone doesn't always send the pointer event for that.
  const onTouch = useEffectEvent((event: TouchEvent) => {
    if (event.touches.length !== 1) letGo();
  });

  useEffect(() => {
    let frame = requestAnimationFrame(function draw() {
      onFrame();
      frame = requestAnimationFrame(draw);
    });
    const strip = scroller.current;
    const handle = (event: TouchEvent) => onTouch(event);
    const types = ["touchstart", "touchend", "touchcancel"] as const;
    for (const type of types) strip?.addEventListener(type, handle);
    return () => {
      cancelAnimationFrame(frame);
      for (const type of types) strip?.removeEventListener(type, handle);
    };
  }, [scroller]);

  return {
    // True from the end of a drag until the next touch. The browser also reports the end of a drag as a tap.
    justDragged,
    handlers: (part: Part) => ({
      onPointerDown: onPointerDown(part),
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onLostPointerCapture: onPointerEnd,
    }),
  };
}
