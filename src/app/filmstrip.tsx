"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { clamp } from "@/lib/clamp";
import { clock } from "@/lib/clock";
import { onesIn, stops as stopsOf, type Count } from "@/lib/eight-counts";
import type { Loop } from "@/lib/loop";
import { openPictureMaker, type PictureMaker } from "@/lib/picture-maker";
import { ZoomIcon } from "./icons";
import { LoopBox } from "./loop-box";
import { useStripDrag } from "./use-strip-drag";

// How wide a second is, in pixels. Chosen on a real iPhone with the test page.
const STARTING_ZOOM = 16;
const CLOSEST_ZOOM = 176;
const ZOOM_PER_TAP = 1.7;
// Seconds between pictures. The closest spacing that keeps a picture this wide is used. Narrower ones would cut
// off the dancer's arms.
const SPACINGS = [0.25, 0.5, 1, 2, 4, 8, 16, 32, 64, 128, 256];
const NARROWEST_PICTURE = 32;
// Leaves the filmstrip where the dancer put it for a while before following the video again.
const FOLLOW_AGAIN_AFTER = 2500;
const SCROLL_STEP = 100;
// The live picture: twice the height it's shown at, and how often it's drawn, in milliseconds.
const LIVE_HEIGHT = 176;
const LIVE_EVERY = 50;
// Some browsers have the new picture ready only a moment after a paused video has moved.
const KEEP_DRAWING_FOR = 600;
// Room before the first picture and after the last one, so a loop's handles fit there too. In pixels.
const ROOM = 28;
// How far from the marker a finger can grab it, in pixels. Less with a loop, to leave some of the loop to drag.
const GRAB = 22;
const GRAB_WITH_LOOP = 14;
// How wide an 8-count has to be to show its line, and its number too. In pixels.
const ROOM_FOR_LINES = 10;
const ROOM_FOR_NUMBERS = 26;

type FilmstripProps = {
  video: RefObject<HTMLVideoElement | null>;
  videoUrl: string;
  duration: number;
  mirrored: boolean;
  loop: Loop | null;
  count: Count | null;
  // Nothing is drawn while it can't be seen.
  hidden: boolean;
  onLoopChange: (loop: Loop) => void;
  // Shown under the pictures, which make room for it.
  children?: ReactNode;
};

// The video as a row of small pictures. Drag the marker or tap to go to a moment, drag anywhere else to scroll,
// and pinch or use the buttons to zoom.
// The loop box lies on top of the pictures, and of the lines that 8-counts have on every 1. A picture stands for a second or more, and a dancer moves a lot in
// that time, so the one under the marker shows the video itself, live.
export function Filmstrip({ video, videoUrl, duration, mirrored, loop, count, hidden, onLoopChange, children }: FilmstripProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const markerGrab = useRef<HTMLDivElement>(null);
  // Where the finger has the marker, or null when it isn't being dragged. The video can be a little behind.
  const held = useRef<number | null>(null);
  const live = useRef<HTMLCanvasElement>(null);
  const liveDrawn = useRef({ time: -1, movedAt: 0, at: -Infinity });
  const maker = useRef<PictureMaker | null>(null);
  const scrollAfterZoom = useRef<number | null>(null);
  const lastTouched = useRef(-Infinity);
  const [width, setWidth] = useState(0);
  const [wantedZoom, setWantedZoom] = useState(STARTING_ZOOM);
  const [scrolled, setScrolled] = useState(0);
  const [place, setPlace] = useState(0);
  const [pictures, setPictures] = useState<ReadonlyMap<number, string | null>>(new Map());

  const widest = Math.max(1, width - 2 * ROOM) / duration;
  const closest = Math.max(CLOSEST_ZOOM, widest);
  const zoom = clamp(wantedZoom, widest, closest);
  const spacing = SPACINGS.find((seconds) => seconds * zoom >= NARROWEST_PICTURE) ?? SPACINGS[SPACINGS.length - 1];

  // Where a moment is on the filmstrip, in pixels from its left edge, and back again.
  const xOf = (moment: number) => ROOM + moment * zoom;
  const momentAt = (x: number) => (x - ROOM) / zoom;

  // Only the pictures on the screen, and a few on either side, are made and drawn.
  const from = Math.max(0, Math.floor(momentAt(scrolled - SCROLL_STEP) / spacing));
  const to = Math.min(Math.ceil(duration / spacing), Math.ceil(momentAt(scrolled + width + 2 * SCROLL_STEP) / spacing));
  // Each picture is of the moment at its own middle.
  const tiles = width
    ? Array.from({ length: Math.max(0, to - from) }, (_, index) => {
        const start = (from + index) * spacing;
        const end = Math.min(start + spacing, duration);
        return { start, end, middle: (start + end) / 2 };
      })
    : [];
  const nextMissing = tiles.find(({ middle }) => !pictures.has(middle))?.middle;

  // Until a picture is ready, the closest one stands in for it.
  const pictureFor = (moment: number) => {
    let best: number | undefined;
    for (const [made, picture] of pictures) {
      if (picture && (best === undefined || Math.abs(made - moment) < Math.abs(best - moment))) best = made;
    }
    return best === undefined ? null : pictures.get(best);
  };

  useEffect(() => {
    const opened = openPictureMaker(videoUrl);
    maker.current = opened;
    return () => opened.close();
  }, [videoUrl]);

  useEffect(() => {
    if (hidden || nextMissing === undefined) return;
    maker.current?.at(nextMissing).then((picture) => {
      setPictures((before) => (before.has(nextMissing) ? before : new Map(before).set(nextMissing, picture)));
    });
  }, [hidden, nextMissing]);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const reveal = (seconds: number) => {
    const element = scroller.current;
    if (!element) return;
    const x = xOf(seconds);
    if (x < element.scrollLeft || x > element.scrollLeft + element.clientWidth - 8) {
      element.scrollLeft = x - element.clientWidth * 0.15;
    }
  };

  const drawMarker = useEffectEvent(() => {
    const element = video.current;
    if (!element || !marker.current) return;
    const transform = `translateX(${xOf(held.current ?? element.currentTime)}px)`;
    marker.current.style.transform = transform;
    if (markerGrab.current) {
      markerGrab.current.style.transform = transform;
      // While a loop plays, the marker keeps passing under the finger, so there a drag always moves the loop.
      markerGrab.current.style.pointerEvents = loop && !element.paused ? "none" : "auto";
    }
    if (!element.paused && performance.now() - lastTouched.current > FOLLOW_AGAIN_AFTER) reveal(element.currentTime);
  });

  const drawLive = useEffectEvent((now: number) => {
    const element = video.current;
    const canvas = live.current;
    if (hidden || !element || !canvas || element.readyState < 2 || !element.videoWidth) return;
    const time = element.currentTime;
    const start = Math.floor(Math.min(time, duration - 0.001) / spacing) * spacing;
    canvas.style.left = `${start * zoom}px`;
    canvas.style.width = `${(Math.min(start + spacing, duration) - start) * zoom + 1}px`;

    const drawn = liveDrawn.current;
    if (time !== drawn.time) {
      drawn.time = time;
      drawn.movedAt = now;
    }
    if (now - drawn.at < LIVE_EVERY || now - drawn.movedAt > KEEP_DRAWING_FOR) return;
    drawn.at = now;
    const wide = Math.round((LIVE_HEIGHT * element.videoWidth) / element.videoHeight);
    if (canvas.width !== wide) canvas.width = wide;
    canvas.getContext("2d")?.drawImage(element, 0, 0, canvas.width, canvas.height);
  });

  useEffect(() => {
    let frame = requestAnimationFrame(function draw(now) {
      drawMarker();
      drawLive(now);
      frame = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const update = () => setPlace(element.currentTime);
    element.addEventListener("timeupdate", update);
    return () => element.removeEventListener("timeupdate", update);
  }, [video]);

  // Zooms so that the moment at this point across the screen stays where it is.
  const zoomTo = (wanted: number, moment: number, across: number) => {
    const next = clamp(wanted, widest, closest);
    // No further than the filmstrip can scroll, or pictures would be made for a place that never shows.
    const furthest = Math.max(0, duration * next + 2 * ROOM - width);
    const left = clamp(ROOM + moment * next - across, 0, furthest);
    setWantedZoom(next);
    if (next === zoom) {
      // At either limit there's no new width to wait for, and two fingers only scroll.
      scrollAfterZoom.current = null;
      if (scroller.current) scroller.current.scrollLeft = left;
      return;
    }
    scrollAfterZoom.current = left;
    setScrolled(Math.floor(left / SCROLL_STEP) * SCROLL_STEP);
  };

  // The filmstrip can only scroll to its new place once it has its new width.
  useLayoutEffect(() => {
    if (scroller.current && scrollAfterZoom.current !== null) scroller.current.scrollLeft = scrollAfterZoom.current;
    scrollAfterZoom.current = null;
  }, [zoom]);

  const zoomBy = (times: number) => {
    const element = scroller.current;
    if (!element) return;
    lastTouched.current = performance.now();
    // Keeps the marker in place when it's on the screen, or else the middle.
    const markerAcross = xOf(video.current?.currentTime ?? 0) - element.scrollLeft;
    const across = markerAcross >= 0 && markerAcross <= width ? markerAcross : width / 2;
    zoomTo(zoom * times, momentAt(element.scrollLeft + across), across);
  };

  const pinch = useRef<{ gap: number; zoom: number; moment: number } | null>(null);
  const onTouch = useEffectEvent((event: TouchEvent) => {
    lastTouched.current = performance.now();
    const element = scroller.current;
    if (!element || event.touches.length !== 2) {
      pinch.current = null;
      return;
    }
    // Stops the page from zooming too, and the end of the pinch from counting as a tap.
    if (event.cancelable) event.preventDefault();
    const [one, other] = event.touches;
    const gap = Math.max(20, Math.hypot(one.clientX - other.clientX, one.clientY - other.clientY));
    const across = (one.clientX + other.clientX) / 2 - element.getBoundingClientRect().left;
    if (pinch.current && event.type === "touchmove") {
      zoomTo((pinch.current.zoom * gap) / pinch.current.gap, pinch.current.moment, across);
    } else {
      pinch.current = { gap, zoom, moment: momentAt(element.scrollLeft + across) };
    }
  });

  // React's own touch handlers can't stop the browser's pinch, so these are added by hand.
  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const handle = (event: TouchEvent) => onTouch(event);
    const types = ["touchstart", "touchmove", "touchend", "touchcancel"] as const;
    for (const type of types) element.addEventListener(type, handle, { passive: false });
    return () => {
      for (const type of types) element.removeEventListener(type, handle);
    };
  }, []);

  const jumpTo = (seconds: number) => {
    const element = video.current;
    if (!element) return;
    element.currentTime = clamp(seconds, 0, duration);
    setPlace(element.currentTime);
  };

  const { handlers: markerHandlers, justDragged } = useStripDrag<"marker">({
    video,
    scroller,
    momentAt,
    onStart: () => (held.current = video.current?.currentTime ?? 0),
    onMove: (_, to) => (held.current = clamp(to, 0, duration)),
    onEnd: () => {
      const chosen = held.current ?? 0;
      held.current = null;
      setPlace(chosen);
      return chosen;
    },
  });
  const grab = loop ? GRAB_WITH_LOOP : GRAB;

  const onKeyDown = (event: KeyboardEvent) => {
    const now = video.current?.currentTime ?? 0;
    const target = {
      ArrowRight: now + 1,
      ArrowUp: now + 1,
      ArrowLeft: now - 1,
      ArrowDown: now - 1,
      Home: 0,
      End: duration,
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    jumpTo(target);
    reveal(clamp(target, 0, duration));
  };

  const zoomButton = "tool -outline-offset-3 aria-disabled:text-ink/40";

  return (
    <div className="flex h-full">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div
          ref={scroller}
          data-testid="filmstrip"
          className="min-h-0 flex-1 touch-pan-x touch-pan-y overflow-x-auto overflow-y-hidden rounded-tile bg-panel select-none [scrollbar-width:none]"
          onWheel={() => (lastTouched.current = performance.now())}
          onScroll={(event) => setScrolled(Math.floor(event.currentTarget.scrollLeft / SCROLL_STEP) * SCROLL_STEP)}
        >
          <div
            className="relative isolate h-full overflow-hidden"
            style={{ width: width ? duration * zoom + 2 * ROOM : "100%" }}
            onClick={(event) => jumpTo(momentAt(event.clientX - event.currentTarget.getBoundingClientRect().left))}
          >
            <div
              role="slider"
              tabIndex={0}
              aria-label="Place in the video"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(place)}
              aria-valuetext={`${clock(place)} of ${clock(Math.round(duration))}`}
              className="absolute inset-y-0 overflow-hidden -outline-offset-3"
              style={{ left: ROOM, right: ROOM }}
              onKeyDown={onKeyDown}
            >
              {tiles.map(({ start, end, middle }) => {
                const picture = pictureFor(middle);
                return (
                  picture && (
                    // eslint-disable-next-line @next/next/no-img-element -- made on the phone, so there is nothing to optimise
                    <img
                      key={start}
                      src={picture}
                      alt=""
                      draggable={false}
                      className={`pointer-events-none absolute inset-y-0 h-full max-w-none object-cover ${mirrored ? "-scale-x-100" : ""}`}
                      style={{ left: start * zoom, width: (end - start) * zoom + 1 }}
                    />
                  )
                );
              })}
              <canvas
                ref={live}
                data-testid="live-picture"
                width={1}
                height={LIVE_HEIGHT}
                className={`pointer-events-none absolute inset-y-0 h-full object-cover ${mirrored ? "-scale-x-100" : ""}`}
                style={{ width: 0 }}
              />
            </div>
            {count && <CountLines count={count} duration={duration} zoom={zoom} xOf={xOf} />}
            {loop && (
              <LoopBox
                video={video}
                scroller={scroller}
                loop={loop}
                duration={duration}
                stops={count && stopsOf(count, duration)}
                xOf={xOf}
                momentAt={momentAt}
                onChange={onLoopChange}
              />
            )}
            <div
              ref={markerGrab}
              data-testid="marker-grab"
              className="absolute inset-y-0 z-1 cursor-ew-resize touch-none [-webkit-touch-callout:none]"
              style={{ left: -grab, width: 2 * grab }}
              {...markerHandlers("marker")}
              // A tap here still jumps to that moment. The end of a drag isn't a tap.
              onClick={(event) => justDragged.current && event.stopPropagation()}
            />
            <div
              ref={marker}
              data-testid="place-marker"
              className="pointer-events-none absolute inset-y-0 -left-0.5 z-2 w-1 bg-action shadow-[0_0_0_1px_var(--color-page)]"
            >
              <div className="absolute top-0 -left-1.5 h-3.5 w-4 rounded-b-[5px] bg-action" />
            </div>
          </div>
        </div>
        {children}
      </div>
      <div className="flex w-16 shrink-0 flex-col">
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          aria-disabled={zoom >= closest}
          onClick={() => zoomBy(ZOOM_PER_TAP)}
          className={zoomButton}
        >
          <ZoomIcon closer />
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          aria-disabled={zoom <= widest}
          onClick={() => zoomBy(1 / ZOOM_PER_TAP)}
          className={zoomButton}
        >
          <ZoomIcon />
        </button>
      </div>
    </div>
  );
}

type CountLinesProps = { count: Count; duration: number; zoom: number; xOf: (moment: number) => number };

// A line on every 1, with the number of the 8-count that starts there. Dark sides keep it readable on light pictures.
// Zoomed far out, the lines would hide the pictures, so they wait until there is room for them.
function CountLines({ count, duration, zoom, xOf }: CountLinesProps) {
  const width = 8 * count.beat * zoom;
  if (width < ROOM_FOR_LINES) return null;
  const last = stopsOf(count, duration).at(-1)!;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
      {onesIn(count, duration).map((one, index) => (
        <div key={index} data-testid="count-line" className="absolute inset-y-0" style={{ left: xOf(one) - 2 }}>
          <div className="h-full w-1 border-x border-page bg-ink" />
          {width >= ROOM_FOR_NUMBERS && one < last && (
            <span className="absolute bottom-1 left-1 bg-page/80 px-1 text-xs leading-4 font-bold tabular-nums">{index + 1}</span>
          )}
        </div>
      ))}
    </div>
  );
}
