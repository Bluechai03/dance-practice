"use client";

import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from "react";
import { flushSync } from "react-dom";
import { jumpBackTo, newLoop, nudgeHandle, type Handle, type Loop } from "@/lib/loop";
import { Filmstrip } from "./filmstrip";
import { Glow } from "./glow";
import { ChangeVideoIcon, FullViewIcon, LoopIcon, MirrorIcon, OriginalIcon, PauseIcon, PlayIcon } from "./icons";
import { LoopEnds } from "./loop-ends";
import { ExactSpeed, QuickSpeeds } from "./speed";
import { Tool } from "./tool";

// A dance from TikTok or Instagram is much taller than wide, so the controls go beside it. From about square,
// a video is bigger with the controls under it.
const WIDE = 0.85;

type PlayerProps = {
  videoUrl: string;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
  onFail: () => void;
  onPickAnother: () => void;
};

// Shows one video in full, inside the page, and plays it: play and pause, a filmstrip to
// find a moment, a loop to repeat a move, mirror, and speed. Nothing covers the video. Where the controls
// go is decided by the `practice` grid in globals.css.
export function Player({ videoUrl, playing, onPlayingChange, onFail, onPickAnother }: PlayerProps) {
  const video = useRef<HTMLVideoElement>(null);
  // What the dancer has set. It's kept while the original shows, so switching back brings it all back.
  const [chosenMirrored, setChosenMirrored] = useState(false);
  const [chosenSpeed, setChosenSpeed] = useState(1);
  // Null while the whole video plays.
  const [chosenLoop, setChosenLoop] = useState<Loop | null>(null);
  const [original, setOriginal] = useState(false);
  const changed = chosenMirrored || chosenSpeed !== 1 || chosenLoop !== null;

  // What the video does now.
  const mirrored = chosenMirrored && !original;
  const speed = original ? 1 : chosenSpeed;
  const loop = original ? null : chosenLoop;

  // Using a control means the dancer wants their own settings again.
  const setMirrored = (value: boolean) => {
    setChosenMirrored(value);
    setOriginal(false);
  };
  const setSpeed = (value: number) => {
    setChosenSpeed(value);
    setOriginal(false);
  };
  const setLoop = (value: Loop | null) => {
    setChosenLoop(value);
    setOriginal(false);
  };

  // Null until the video says, so the filmstrip's space can be kept for it.
  const [duration, setDuration] = useState<number | null>(null);

  // Width divided by height. Null until the video says.
  const [shape, setShape] = useState<number | null>(null);
  const exactButton = useRef<HTMLButtonElement>(null);
  const [exactOpen, setExactOpen] = useState(false);
  const hideButton = useRef<HTMLButtonElement>(null);
  const [controlsHidden, setControlsHidden] = useState(false);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    // Keeps the song sounding like itself when it's slowed.
    element.preservesPitch = true;
    element.playbackRate = speed;
  }, [speed]);

  const jumpBack = () => {
    const element = video.current;
    const to = element && loop && jumpBackTo(loop, element.currentTime);
    if (element && to !== null) element.currentTime = to;
  };

  // Checked before every new frame on the screen. The video's own time events come only about four times a
  // second, which would play the loop's end late.
  const repeat = useEffectEvent(() => {
    if (!video.current?.paused) jumpBack();
  });
  useEffect(() => {
    if (!playing) return;
    let frame = requestAnimationFrame(function check() {
      repeat();
      frame = requestAnimationFrame(check);
    });
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const toggleLoop = () => {
    // In the original, this brings back the loop that was there.
    if (loop) setLoop(null);
    else setLoop(chosenLoop ?? newLoop(video.current?.currentTime ?? 0, duration ?? 0));
  };

  const nudge = (handle: Handle, direction: "earlier" | "later") => {
    const element = video.current;
    if (!element || !loop || !duration) return;
    const nudged = nudgeHandle(loop, handle, direction, duration);
    setLoop(nudged);
    // Shows the moment that was chosen, unless that would interrupt the dancing.
    if (element.paused) element.currentTime = nudged[handle];
  };

  // Closing something puts a keyboard user back on the button that opened it.
  const closeExact = () => {
    setExactOpen(false);
    exactButton.current?.focus();
  };
  const showControls = () => {
    // The button can only take the focus once it shows again.
    flushSync(() => setControlsHidden(false));
    hideButton.current?.focus();
  };

  const toggle = () => {
    const element = video.current;
    if (!element) return;
    if (element.paused) {
      jumpBack();
      // A refused or interrupted start leaves the video paused, and the button still says Play. A
      // file that can't be played is reported by the error event.
      element.play().catch(() => {});
    } else {
      element.pause();
    }
  };

  return (
    <div
      className="practice"
      data-shape={shape === null ? "unknown" : shape > WIDE ? "wide" : "tall"}
      data-controls={controlsHidden ? "hidden" : "shown"}
      onKeyDown={(event) => event.key === "Escape" && controlsHidden && showControls()}
      style={shape === null ? undefined : ({ "--shape": shape } as CSSProperties)}
    >
      <Glow video={video} mirrored={mirrored} />
      <video
        ref={video}
        src={videoUrl}
        playsInline
        preload="auto"
        className={`size-full min-h-0 min-w-0 object-contain [grid-area:video] ${mirrored ? "-scale-x-100" : ""}`}
        onClick={toggle}
        onPlay={() => onPlayingChange(true)}
        onPause={(event) => {
          // A video also pauses at its very end, and a loop that ends there carries on.
          if (!(loop && event.currentTarget.ended)) onPlayingChange(false);
        }}
        onEnded={(event) => {
          // Dragging a loop's end to the end of a paused video also counts as ending.
          if (!loop || !playing) return;
          event.currentTarget.currentTime = loop.start;
          event.currentTarget.play().catch(() => onPlayingChange(false));
        }}
        onLoadedMetadata={(event) => {
          // Some browsers play only the sound of a video they can't show.
          if (event.currentTarget.videoWidth === 0) onFail();
          // iPhones show no picture before the first play unless the video is moved a little.
          else event.currentTarget.currentTime = 0.001;
          setShape(event.currentTarget.videoWidth / event.currentTarget.videoHeight || null);
          // A few files don't say how long they are. They still play, without a filmstrip.
          setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0);
        }}
        onError={onFail}
      />
      <div className="tools">
        <div className="tool-group flex-5 block-tools:flex-none">
          <Tool
            ref={hideButton}
            icon={<FullViewIcon />}
            label="Hide"
            aria-label="Hide controls"
            title="Hide the controls and fill the screen"
            onClick={() => setControlsHidden(true)}
          />
          <Tool icon={<ChangeVideoIcon />} label="Change" aria-label="Change video" title="Change video" onClick={onPickAnother} />
          <Tool
            icon={<OriginalIcon />}
            label="Original"
            title="Switch between your settings and the original video"
            aria-pressed={original && changed}
            aria-disabled={!changed}
            onClick={() => changed && setOriginal(!original)}
            className="aria-disabled:text-ink/40 aria-pressed:bg-on aria-pressed:text-on-ink"
          />
          <Tool
            icon={<MirrorIcon />}
            label="Mirror"
            aria-pressed={mirrored}
            onClick={() => setMirrored(!mirrored)}
            className="aria-pressed:bg-on aria-pressed:text-on-ink"
          />
          <Tool
            icon={<LoopIcon />}
            label="Loop"
            title="Repeat one move"
            aria-pressed={loop !== null}
            onClick={toggleLoop}
            className="aria-pressed:bg-loop aria-pressed:text-on-ink"
          />
        </div>
        <QuickSpeeds
          speed={speed}
          onChange={setSpeed}
          exactOpen={exactOpen}
          exactButton={exactButton}
          onExact={() => (exactOpen ? closeExact() : setExactOpen(true))}
        />
        <Tool
          icon={playing ? <PauseIcon /> : <PlayIcon />}
          label={playing ? "Pause" : "Play"}
          onClick={toggle}
          className="bg-action text-action-ink"
        />
      </div>
      <div className="dock">
        <div inert={exactOpen} className="h-full">
          {!!duration && (
            <Filmstrip
              video={video}
              videoUrl={videoUrl}
              duration={duration}
              mirrored={mirrored}
              loop={loop}
              onLoopChange={setLoop}
            >
              {loop && <LoopEnds loop={loop} duration={duration} onNudge={nudge} />}
            </Filmstrip>
          )}
        </div>
        {exactOpen && <ExactSpeed speed={speed} onChange={setSpeed} onClose={closeExact} />}
      </div>
      {controlsHidden && (
        <button
          type="button"
          autoFocus
          aria-label="Show controls"
          title="Show controls"
          onClick={showControls}
          className="pane fixed top-[env(safe-area-inset-top)] right-[env(safe-area-inset-right)] grid size-12 place-items-center -outline-offset-3"
        >
          <FullViewIcon leave />
        </button>
      )}
    </div>
  );
}
