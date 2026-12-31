"use client";

import { useEffect, useRef, useState } from "react";
import { opensAsVideo } from "@/lib/opens-as-video";
import { openSampleDance } from "@/lib/sample-dance";
import { useWakeLock } from "@/lib/use-wake-lock";
import { Count } from "./count";
import { Player } from "./player";
import { SaveGuide } from "./save-guide";

// How long the message stays on an open video, in milliseconds.
const MESSAGE_STAYS = 6000;
// How long a slow connection gets to bring the sample dance, in milliseconds.
const SAMPLE_GIVES_UP_AFTER = 30_000;

// The practice screen: pick a video from the device, or the sample dance, then play it. A picked video is read
// straight from the device and never uploaded.
export function Practice() {
  const picker = useRef<HTMLInputElement>(null);
  const lastPicked = useRef<string>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  // What couldn't be opened, for the message.
  const [failed, setFailed] = useState<"video" | "sample" | null>(null);
  const sampleRequest = useRef<AbortController>(null);
  const [sampleOpening, setSampleOpening] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  useWakeLock(playing);

  // Lets go of the previous video when another one is picked.
  useEffect(() => {
    if (!videoUrl) return;
    return () => URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  useEffect(() => {
    if (!failed || !videoUrl) return;
    const timer = setTimeout(() => setFailed(null), MESSAGE_STAYS);
    return () => clearTimeout(timer);
  }, [failed, videoUrl]);

  const forgetSample = () => {
    sampleRequest.current?.abort();
    sampleRequest.current = null;
    setSampleOpening(false);
  };

  const openSample = async () => {
    if (sampleRequest.current) return;
    const request = new AbortController();
    sampleRequest.current = request;
    setFailed(null);
    setSampleOpening(true);
    const timer = setTimeout(() => request.abort(), SAMPLE_GIVES_UP_AFTER);
    const sample = await openSampleDance(request.signal);
    clearTimeout(timer);
    // The dancer chose something else in the meantime.
    if (sampleRequest.current !== request) {
      if (sample) URL.revokeObjectURL(sample);
      return;
    }
    forgetSample();
    if (sample) setVideoUrl(sample);
    else setFailed("sample");
  };

  const openVideo = async (file: File) => {
    forgetSample();
    setFailed(null);
    const picked = URL.createObjectURL(file);
    lastPicked.current = picked;
    // An open video, and what was set for it, goes away only for one that can be shown.
    const opens = !videoUrl || (await opensAsVideo(picked));
    const stillWanted = lastPicked.current === picked;
    if (!opens || !stillWanted) {
      URL.revokeObjectURL(picked);
      if (stillWanted) setFailed("video");
      return;
    }
    setPlaying(false);
    setGuideOpen(false);
    setVideoUrl(picked);
  };

  const giveUp = () => {
    setFailed("video");
    setPlaying(false);
    setVideoUrl(null);
  };

  const pick = () => picker.current?.click();

  return (
    <main className="relative isolate flex h-dvh flex-col">
      {/* The bar around the page on a phone. */}
      <meta name="theme-color" content="#161616" />
      <input
        ref={picker}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void openVideo(file);
          // Lets the same file be picked again after a failure.
          event.target.value = "";
        }}
      />

      {videoUrl ? (
        <Player
          key={videoUrl}
          videoUrl={videoUrl}
          playing={playing}
          pickFailed={failed !== null}
          onPlayingChange={setPlaying}
          onFail={giveUp}
          onPickAnother={pick}
        />
      ) : guideOpen ? (
        <SaveGuide onBack={() => setGuideOpen(false)} onPick={pick} />
      ) : (
        <div className="start-screen">
          <div className="beside:w-min">
            <h1 className="shout text-[min(38vw,18dvh)] beside:text-[min(32dvh,16.5vw)]">
              Run it <br />
              back
            </h1>
            <p className="pt-5 text-lg text-quiet short:pt-3">
              Use a video you’ve saved. <span className="inline-block">It’s never uploaded.</span>
            </p>
          </div>
          <div className="flex min-h-0 w-full flex-1 flex-col sm:max-w-md beside:mt-0! beside:max-w-none">
            {failed && (
              <p role="alert" className="pb-3 text-lg font-semibold">
                {failed === "sample" ? (
                  <>
                    The sample can’t be opened. <span className="inline-block">Try again, or choose a video.</span>
                  </>
                ) : (
                  <>
                    That video can’t be opened. <span className="inline-block">Try another one.</span>
                  </>
                )}
              </p>
            )}
            <Count className="-mb-12 min-h-0 flex-1 max-sm:-mx-2 short:-mb-8" />
            <div className="sheet relative flex shrink-0 flex-col pt-16! short:pt-11!">
            <button type="button" onClick={pick} className="main-button">
              Choose a video
            </button>
            <button
              type="button"
              onClick={() => void openSample()}
              aria-disabled={sampleOpening}
              className="mt-2 min-h-12 self-start text-left font-semibold underline decoration-2 underline-offset-4 aria-disabled:no-underline"
            >
              <span aria-live="polite" className={sampleOpening ? "motion-safe:animate-pulse" : ""}>
                {sampleOpening ? "Opening the sample dance…" : "Try a sample dance"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                forgetSample();
                setGuideOpen(true);
              }}
              className="min-h-12 self-start text-left font-semibold underline decoration-2 underline-offset-4"
            >
              Save one from TikTok or Instagram
            </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
