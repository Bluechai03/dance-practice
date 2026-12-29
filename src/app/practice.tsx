"use client";

import { useEffect, useRef, useState } from "react";
import { useWakeLock } from "@/lib/use-wake-lock";
import { Crew } from "./crew";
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
    <main className="flex h-dvh flex-col beside:flex-row">
      {/* The bar around the page on a phone. */}
      <meta name="theme-color" content="#161616" />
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
          <h1 className="shout text-[min(23vw,12.5dvh)] beside:text-[min(21dvh,12vw)]">
            Learn it <br />
            before the <br />
            trend dies
          </h1>
          <div className="flex min-h-0 w-full flex-1 flex-col sm:max-w-md beside:mt-0! beside:max-w-none">
            {failed && (
              <p role="alert" className="pb-3 text-lg font-semibold">
                That video can’t be opened. <span className="inline-block">Try another one.</span>
              </p>
            )}
            <div className="beams relative min-h-0 flex-1 max-sm:-mx-4">
              <Crew className="absolute inset-0 size-full" />
            </div>
            <button type="button" onClick={pick} className="shout min-h-18 shrink-0 max-sm:-mx-4 bg-action px-4 text-4xl text-action-ink">
              Choose a video
            </button>
            <p className="pt-3 text-quiet">
              Use one saved on your phone. <span className="inline-block">It’s never uploaded.</span>
            </p>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="min-h-12 self-start text-left font-semibold underline decoration-2 underline-offset-4"
            >
              Save one from TikTok or Instagram
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
