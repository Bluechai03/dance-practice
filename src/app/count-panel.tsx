import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { flushSync } from "react-dom";
import { addTap, countFromTaps, numberAt, shiftCount, type Count } from "@/lib/eight-counts";
import type { Music } from "./use-music";

const TAPS = 8;
// How long the tap area stays after the last tap, in milliseconds. A dancer who goes on tapping would otherwise
// press what appears under it.
const TAPS_STAY = 1000;

const statusOf = (music: Music | null, count: Count | null, tapsRefused: boolean) => {
  if (tapsRefused) return "Too fast or too slow. Tap 1 to 8 again.";
  if (count) {
    return {
      clear: "Check the count on the video. Move it if it’s off.",
      unclear: "Not a clear beat. If the count is off, tap 1 to 8.",
      taps: "Counted from your taps. It may drift in a long video.",
    }[count.trust];
  }
  if (!music) return "Listening for the beat…";
  if (!music.beat) return "No beat to hear. Tap 1 to 8 as it plays.";
  if (music.beat.trust === "unclear") return "The beat isn’t clear. Tap 1 to 8 as it plays.";
  return `${Math.round(60 / music.beat.beat)} beats a minute. Now tap “This is 1” on a 1.`;
};

type CountPanelProps = {
  video: RefObject<HTMLVideoElement | null>;
  // Null while the app is still listening.
  music: Music | null;
  count: Count | null;
  onChange: (count: Count | null) => void;
  // Puts a 1 at a moment, in time with the beat.
  onOneAt: (beat: Count, moment: number) => void;
  tapping: boolean;
  onTapping: (tapping: boolean) => void;
  // Starts the video if it's paused.
  onPlay: () => void;
  onClose: () => void;
};

// Sets the 8-counts: say where a 1 is, or tap along. It takes the filmstrip's place while it's open, like the panel
// for an exact speed. Buttons that can't work yet stay focusable, so a keyboard user doesn't lose their place.
export function CountPanel({ video, music, count, onChange, onOneAt, tapping, onTapping, onPlay, onClose }: CountPanelProps) {
  const oneButton = useRef<HTMLButtonElement>(null);
  const tapButton = useRef<HTMLButtonElement>(null);
  const [tapsRefused, setTapsRefused] = useState(false);
  // Where the video was when the finger landed. A click comes only once it's lifted, which is late for a beat.
  const landedAt = useRef<number | null>(null);
  // What "This is 1" puts a 1 on.
  const beat = count ?? music?.beat;

  const change = (value: Count | null) => {
    setTapsRefused(false);
    onChange(value);
  };
  const stopTapping = () => {
    // The button can only be focused once it's no longer inert.
    flushSync(() => onTapping(false));
    tapButton.current?.focus();
  };

  const button =
    "tool min-h-11! max-h-none rounded-tile bg-panel px-2 text-sm whitespace-nowrap -outline-offset-3 aria-disabled:text-ink/40 beside:px-1 beside:text-[0.8125rem]";

  return (
    <div
      role="group"
      aria-label="8-count"
      className="absolute inset-0 z-2 bg-page p-[inherit] pr-[max(--spacing(1.5),env(safe-area-inset-right))]"
      onKeyDown={(event) => event.key === "Escape" && (tapping ? stopTapping() : onClose())}
    >
      {tapping && (
        <TapArea
          video={video}
          onPlay={onPlay}
          onTapped={(taps) => {
            const found = countFromTaps(taps, (tempo) => music?.beatNear(tempo) ?? null);
            setTapsRefused(!found);
            if (found) onChange(found);
          }}
          onDone={stopTapping}
        />
      )}
      {/* Under the tap area, only the message can still be read out. It says what became of the taps. */}
      <div className="flex size-full flex-col gap-1">
        <div className="flex flex-1 items-stretch gap-1.5">
          <p role="status" className="flex min-w-0 flex-1 items-center text-sm leading-tight font-medium [font-stretch:88%] beside:text-[0.8125rem]">
            <span>{statusOf(music, count, tapsRefused)}</span>
          </p>
          <div inert={tapping} className="flex gap-1.5">
            {count && (
              <button
                type="button"
                onClick={() => {
                  change(null);
                  oneButton.current?.focus();
                }}
                className={`${button} flex-none`}
              >
                Remove
              </button>
            )}
            <button type="button" onClick={onClose} className={`${button} w-14 flex-none beside:w-12`}>
              Done
            </button>
          </div>
        </div>
        <div inert={tapping} className="flex flex-1 items-stretch gap-1.5">
          <button
            ref={oneButton}
            type="button"
            autoFocus
            aria-disabled={!beat}
            onPointerDown={() => (landedAt.current = video.current?.currentTime ?? null)}
            onClick={(event) => {
              // A keyboard's click has no finger, and gives 0 here.
              const moment = (event.detail ? landedAt.current : null) ?? video.current?.currentTime;
              landedAt.current = null;
              if (!beat || moment === undefined) return;
              setTapsRefused(false);
              onOneAt(beat, moment);
            }}
            className={button}
          >
            This is 1
          </button>
          <button
            ref={tapButton}
            type="button"
            onClick={() => {
              setTapsRefused(false);
              onTapping(true);
            }}
            className={button}
          >
            Tap 1 to 8
          </button>
          <div role="group" aria-label="Move the count" className="flex flex-none rounded-tile bg-panel">
            <Move label="Count sooner" sign="−" onClick={count && (() => change(shiftCount(count, "sooner")))} />
            <span aria-hidden="true" className={`self-center text-sm font-semibold ${count ? "" : "text-ink/40"}`}>
              Move
            </span>
            <Move label="Count later" sign="+" onClick={count && (() => change(shiftCount(count, "later")))} />
          </div>
        </div>
      </div>
    </div>
  );
}

function Move({ label, sign, onClick }: { label: string; sign: string; onClick: (() => void) | null }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-disabled={!onClick}
      onClick={() => onClick?.()}
      className="tool min-h-11! w-11 max-h-none flex-none text-2xl -outline-offset-3 aria-disabled:text-ink/40"
    >
      {sign}
    </button>
  );
}

type TapAreaProps = {
  video: RefObject<HTMLVideoElement | null>;
  onPlay: () => void;
  // Gets the moments in the video of the eight taps.
  onTapped: (taps: number[]) => void;
  onDone: () => void;
};

// One big button to tap on every beat. A tap counts as soon as the finger lands, because lifting it comes later.
function TapArea({ video, onPlay, onTapped, onDone }: TapAreaProps) {
  const [taps, setTaps] = useState<number[]>([]);
  const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(leaving.current), []);

  const tap = () => {
    const element = video.current;
    if (!element) return;
    let now = taps;
    if (taps.length < TAPS) {
      if (element.paused) return;
      now = addTap(taps, element.currentTime);
      setTaps(now);
      if (now.length === TAPS) onTapped(now);
    }
    if (now.length < TAPS) return;
    clearTimeout(leaving.current);
    leaving.current = setTimeout(onDone, TAPS_STAY);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if ((event.key === "Enter" || event.key === " ") && !event.repeat) tap();
  };

  return (
    <div className="absolute inset-0 z-1 flex gap-1.5 bg-page p-[inherit]">
      <button
        type="button"
        autoFocus
        onPointerDown={(event) => event.button === 0 && tap()}
        onKeyDown={onKeyDown}
        // A phone lets a video start on a finished tap only.
        onClick={() => taps.length < TAPS && onPlay()}
        className="flex min-w-0 flex-1 touch-none items-center justify-center gap-3 rounded-tile bg-panel font-semibold -outline-offset-3 select-none [-webkit-touch-callout:none]"
      >
        <span className="shout w-[1ch] text-center text-6xl tabular-nums">{taps.length}</span>
        <span>Tap on every beat, from 1 to 8</span>
      </button>
      <button type="button" onClick={onDone} className="w-16 flex-none rounded-tile bg-panel text-sm font-semibold -outline-offset-3">
        Cancel
      </button>
    </div>
  );
}

// The number to dance on now, over the video. It's written straight to the page for every new frame on the screen,
// so that it changes on the beat and nothing else is drawn again.
export function CountNumber({ video, count }: { video: RefObject<HTMLVideoElement | null>; count: Count }) {
  const number = useRef<HTMLParagraphElement>(null);

  const draw = useEffectEvent(() => {
    if (!video.current || !number.current) return;
    const now = String(numberAt(count, video.current.currentTime));
    if (number.current.textContent !== now) number.current.textContent = now;
  });
  useEffect(() => {
    let frame = requestAnimationFrame(function look() {
      draw();
      frame = requestAnimationFrame(look);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <p
      ref={number}
      aria-hidden="true"
      data-testid="count-number"
      className="shout pane pointer-events-none z-1 mb-3 flex size-24 items-center justify-center self-end justify-self-center rounded-tile text-7xl tabular-nums [grid-area:video]"
    />
  );
}
