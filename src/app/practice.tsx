"use client";

import { useEffect, useRef, useState } from "react";
import { useWakeLock } from "@/lib/use-wake-lock";
import { Player } from "./player";

// The practice screen: pick a video from the phone, then play it. The video is read straight from the
// phone and never uploaded.
export function Practice() {
  const picker = useRef<HTMLInputElement>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  useWakeLock(playing);

  // Lets go of the previous video when another one is picked.
  useEffect(() => {
    if (!videoUrl) return;
    return () => URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  const openVideo = (file: File) => {
    setFailed(false);
    setPlaying(false);
    setVideoUrl(URL.createObjectURL(file));
  };

  const giveUp = () => {
    setFailed(true);
    setPlaying(false);
    setVideoUrl(null);
  };

  const pick = () => picker.current?.click();

  return (
    <main className="mx-auto flex h-dvh max-w-3xl flex-col gap-3 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sideways:max-w-none sideways:flex-row pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]">
      {/* The colour of the browser's own bars, to match the screen. */}
      <meta name="theme-color" content={videoUrl ? "#1d110c" : "#efd8f0"} />
      <input
        ref={picker}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) openVideo(file);
          // Lets the same file be picked again after a failure.
          event.target.value = "";
        }}
      />

      {videoUrl ? (
        <Player
          key={videoUrl}
          videoUrl={videoUrl}
          playing={playing}
          onPlayingChange={setPlaying}
          onFail={giveUp}
          onPickAnother={pick}
        />
      ) : (
        <div data-screen="start" className="my-auto flex flex-col gap-4 sideways:mx-auto">
          <h1 className="font-serif text-[2.75rem] leading-[1.05] font-light tracking-tight text-balance">Learn a dance, one move at a time</h1>
          <p className="text-lg text-quiet">Choose a video that’s already saved on your phone.</p>
          {failed && (
            <p role="alert" className="bg-panel p-4 text-lg">
              That video can’t be opened. Try another one.
            </p>
          )}
          <button
            type="button"
            onClick={pick}
            className="min-h-14 bg-action px-6 text-lg font-semibold text-action-ink"
          >
            Choose a video
          </button>
        </div>
      )}
    </main>
  );
}
