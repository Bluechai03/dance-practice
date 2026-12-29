"use client";

import { useEffect, useRef, useState } from "react";
import { useWakeLock } from "@/lib/use-wake-lock";
import { Player } from "./player";
import { SaveGuide } from "./save-guide";

// The practice screen: pick a video from the phone, then play it. The video is read straight from the
// phone and never uploaded.
export function Practice() {
  const picker = useRef<HTMLInputElement>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  useWakeLock(playing);

  // Lets go of the previous video when another one is picked.
  useEffect(() => {
    if (!videoUrl) return;
    return () => URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  const openVideo = (file: File) => {
    setFailed(false);
    setPlaying(false);
    setGuideOpen(false);
    setVideoUrl(URL.createObjectURL(file));
  };

  const giveUp = () => {
    setFailed(true);
    setPlaying(false);
    setVideoUrl(null);
  };

  const pick = () => picker.current?.click();

  return (
    <main data-screen={videoUrl ? "practice" : "start"} className="flex h-dvh flex-col beside:flex-row">
      {/* The bar around the page on a phone. */}
      <meta name="theme-color" content={videoUrl ? "#161616" : "#ff5a3c"} />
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
      ) : guideOpen ? (
        <SaveGuide onBack={() => setGuideOpen(false)} onPick={pick} />
      ) : (
        <div className="start-screen">
          {/* As big as the screen allows, in three lines. */}
          <h1 className="font-display text-[min(15.5vw,21dvh)] [@media(max-height:480px)]:text-[17dvh] leading-[0.92] font-extrabold tracking-[-0.02em] [font-stretch:80%]">
            Learn a dance, <br />
            one move <br />
            at a time
          </h1>
          <div className="flex max-w-md flex-col gap-4">
            {failed && (
              <p role="alert" className="text-lg font-semibold">
                That video can’t be opened. <span className="inline-block">Try another one.</span>
              </p>
            )}
            <p className="text-lg text-quiet">
              Use one saved on your phone. <span className="inline-block">It’s never uploaded.</span>
            </p>
            <button
              type="button"
              onClick={pick}
              className="min-h-16 bg-action px-6 text-xl font-semibold text-action-ink"
            >
              Choose a video
            </button>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="min-h-12 text-lg font-semibold underline decoration-2 underline-offset-4"
            >
              Save one from TikTok or Instagram
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
