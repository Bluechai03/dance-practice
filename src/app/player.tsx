"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { jumpBackTo, newLoop, nudgeHandle, type Handle, type Loop } from "@/lib/loop";
import { Filmstrip } from "./filmstrip";
import { Glow } from "./glow";
import { LoopControls } from "./loop-controls";
import { Speed } from "./speed";

type PlayerProps = {
  videoUrl: string;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
  onFail: () => void;
  onPickAnother: () => void;
};

// Shows one video in full, inside the page, and plays it: play and pause, a filmstrip to
// find a moment, a loop to repeat a move, mirror, and speed.
export function Player({ videoUrl, playing, onPlayingChange, onFail, onPickAnother }: PlayerProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [mirrored, setMirrored] = useState(false);
  const [speed, setSpeed] = useState(1);
  // Null until the video says, so the filmstrip's space can be kept for it.
  const [duration, setDuration] = useState<number | null>(null);

  // Null while the whole video plays.
  const [loop, setLoop] = useState<Loop | null>(null);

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

  const toggleLoop = () => setLoop(loop ? null : newLoop(video.current?.currentTime ?? 0, duration ?? 0));

  const nudge = (handle: Handle, direction: "earlier" | "later") => {
    const element = video.current;
    if (!element || !loop || !duration) return;
    const nudged = nudgeHandle(loop, handle, direction, duration);
    setLoop(nudged);
    // Shows the moment that was chosen, unless that would interrupt the dancing.
    if (element.paused) element.currentTime = nudged[handle];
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
    <>
      <Glow video={video} mirrored={mirrored} />
      <video
        ref={video}
        src={videoUrl}
        playsInline
        preload="auto"
        className={`min-h-0 w-full min-w-0 flex-1 object-contain mt-[env(safe-area-inset-top)] beside:mt-0 beside:ml-[env(safe-area-inset-left)] ${mirrored ? "-scale-x-100" : ""}`}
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
          // A few files don't say how long they are. They still play, without a filmstrip.
          setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0);
        }}
        onError={onFail}
      />
      <div className="glass flex flex-col gap-1 border-x-0 border-b-0 pt-2 pr-[max(0.5rem,env(safe-area-inset-right))] pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.5rem,env(safe-area-inset-left))] beside:w-88 beside:shrink-0 beside:justify-center beside:border-t-0 beside:border-l beside:pl-2 lg:w-md">
        {duration === null && <div className="h-35" />}
        {!!duration && (
          <>
            <Filmstrip
              video={video}
              videoUrl={videoUrl}
              duration={duration}
              mirrored={mirrored}
              loop={loop}
              onLoopChange={setLoop}
            />
            <LoopControls loop={loop} duration={duration} onToggle={toggleLoop} onNudge={nudge} />
          </>
        )}
        <Speed speed={speed} onChange={setSpeed} />
        <div className="flex gap-1">
          <button
            type="button"
            onClick={toggle}
            className="shout flex min-h-14 flex-1 items-center justify-center gap-2 bg-action text-4xl text-action-ink"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-7 fill-current">
              <path d={playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4v16l13-8z"} />
            </svg>
            {/* As wide as the longer word, so the icon stays in place. */}
            <span className="w-[2.35em] text-left">{playing ? "Pause" : "Play"}</span>
          </button>
          <button
            type="button"
            aria-pressed={mirrored}
            onClick={() => setMirrored(!mirrored)}
            className="control w-16 text-sm aria-pressed:bg-on aria-pressed:text-on-ink"
          >
            Mirror
          </button>
          <button type="button" onClick={onPickAnother} className="control w-16 bg-transparent text-sm leading-tight text-quiet">
            Change video
          </button>
        </div>
      </div>
    </>
  );
}
