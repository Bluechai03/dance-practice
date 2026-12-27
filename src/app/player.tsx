"use client";

import { useRef } from "react";

type PlayerProps = {
  videoUrl: string;
  playing: boolean;
  onPlayingChange: (playing: boolean) => void;
  onFail: () => void;
  onPickAnother: () => void;
};

// Shows one video in full, inside the page, with a single button to play and pause it.
export function Player({ videoUrl, playing, onPlayingChange, onFail, onPickAnother }: PlayerProps) {
  const video = useRef<HTMLVideoElement>(null);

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
        className="min-h-0 w-full flex-1 rounded-xl bg-black object-contain"
        onClick={toggle}
        onPlay={() => onPlayingChange(true)}
        onPause={() => onPlayingChange(false)}
        onLoadedMetadata={(event) => {
          // Some browsers play only the sound of a video they can't show.
          if (event.currentTarget.videoWidth === 0) onFail();
          // iPhones show no picture before the first play unless the video is moved a little.
          else event.currentTarget.currentTime = 0.001;
        }}
        onError={onFail}
      />
      <div className="flex gap-3">
        <button
          type="button"
          onClick={toggle}
          className="min-h-14 flex-1 rounded-xl bg-action px-6 text-lg font-semibold text-action-ink"
        >
          {playing ? "Pause" : "Play"}
        </button>
        <button type="button" onClick={onPickAnother} className="min-h-14 rounded-xl bg-panel px-5 font-semibold">
          Change video
        </button>
      </div>
    </>
  );
}
