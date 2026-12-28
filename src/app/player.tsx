"use client";

import { useEffect, useRef, useState } from "react";
import { Filmstrip } from "./filmstrip";
import { Speed } from "./speed";

type PlayerProps = {
  videoUrl: string;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
  onFail: () => void;
  onPickAnother: () => void;
};

// Shows one video in full, inside the page, and plays it: play and pause, a filmstrip to
// find a moment, mirror, and speed.
export function Player({ videoUrl, playing, onPlayingChange, onFail, onPickAnother }: PlayerProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [mirrored, setMirrored] = useState(false);
  const [speed, setSpeed] = useState(1);
  // Null until the video says, so the filmstrip's space can be kept for it.
  const [duration, setDuration] = useState<number | null>(null);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    // Keeps the song sounding like itself when it's slowed.
    element.preservesPitch = true;
    element.playbackRate = speed;
  }, [speed]);

  const toggle = () => {
    const element = video.current;
    if (!element) return;
    if (element.paused) {
      // A refused or interrupted start leaves the video paused, and the button still says Play. A
      // file that can't be played is reported by the error event.
      element.play().catch(() => {});
    } else {
      element.pause();
    }
  };

  return (
    <>
      <video
        ref={video}
        src={videoUrl}
        playsInline
        preload="auto"
        className={`min-h-0 w-full min-w-0 flex-1 object-contain mt-[env(safe-area-inset-top)] beside:mt-0 beside:ml-[env(safe-area-inset-left)] ${mirrored ? "-scale-x-100" : ""}`}
        onClick={toggle}
        onPlay={() => onPlayingChange(true)}
        onPause={() => onPlayingChange(false)}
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
      <div className="flex flex-col gap-2 pt-2 pr-[max(1rem,env(safe-area-inset-right))] pb-[max(1rem,env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] beside:w-88 beside:shrink-0 beside:justify-center beside:pt-4 beside:pl-4 lg:w-md">
        {duration === null && <div className="h-22" />}
        {!!duration && <Filmstrip video={video} videoUrl={videoUrl} duration={duration} mirrored={mirrored} />}
        <Speed speed={speed} onChange={setSpeed} />
        <div className="flex gap-2">
          <button
            type="button"
            onClick={toggle}
            className="flex min-h-14 flex-1 items-center justify-center gap-2 bg-action text-xl font-semibold text-action-ink"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 fill-current">
              <path d={playing ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4v16l13-8z"} />
            </svg>
            {playing ? "Pause" : "Play"}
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
