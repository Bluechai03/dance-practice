"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  addDance,
  listDances,
  NEW_DANCE,
  openDance,
  savePicture,
  saveSettings,
  type ListedDance,
  type Settings,
} from "@/lib/dance-store";
import { openPictureMaker } from "@/lib/picture-maker";
import { useWakeLock } from "@/lib/use-wake-lock";
import { Count } from "./count";
import { DanceList } from "./dance-list";
import { Player } from "./player";
import { SaveGuide } from "./save-guide";

// How long the message stays on an open video, in milliseconds.
const MESSAGE_STAYS = 6000;
// The height of a picture in the list, in pixels. Sharp at the size a phone shows it.
const LIST_PICTURE_HEIGHT = 640;

// What can go wrong, and what to do about it. The second part stays on one line.
const MESSAGES = {
  "cant-open": ["That video can’t be opened.", "Try another one."],
  "no-room": ["There’s no room on this phone to save this dance.", "You can still practise it now."],
  failed: ["This dance can’t be saved here.", "You can still practise it now."],
  "video-gone": ["This dance’s video can’t be opened.", "Choose it again as a new dance."],
};
type Problem = keyof typeof MESSAGES;

// A dance on the practice screen. `isNew` until it has been saved.
type OpenedDance = { id: string; video: Blob; videoUrl: string; settings: Settings; isNew: boolean };

// The whole app: the list of dances, and the practice screen for the one that is open. Videos are read straight from
// the phone, kept there, and never uploaded.
export function Practice() {
  const picker = useRef<HTMLInputElement>(null);
  // Null until the phone's storage has been read, so a returning dancer never sees the screen for a new one.
  const [dances, setDances] = useState<ListedDance[] | null>(null);
  const [opened, setOpened] = useState<OpenedDance | null>(null);
  // The one that is open now, for work that finishes later.
  const openedId = useRef<string>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [playing, setPlaying] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  useWakeLock(playing);

  const refresh = async () => setDances(await listDances());
  useEffect(() => {
    listDances()
      .catch((error) => {
        // Some private windows have no storage. A video can still be opened.
        console.warn("The saved dances can't be read", error);
        return [];
      })
      .then(setDances);
  }, []);

  // Lets go of the previous video when another one opens.
  const videoUrl = opened?.videoUrl;
  useEffect(() => {
    if (videoUrl) return () => URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  useEffect(() => {
    if (!problem || !videoUrl) return;
    const timer = setTimeout(() => setProblem(null), MESSAGE_STAYS);
    return () => clearTimeout(timer);
  }, [problem, videoUrl]);

  const open = (dance: Omit<OpenedDance, "videoUrl">) => {
    openedId.current = dance.id;
    setProblem(null);
    setPlaying(false);
    setGuideOpen(false);
    setOpened({ ...dance, videoUrl: URL.createObjectURL(dance.video) });
  };

  const showDances = (because: Problem | null = null) => {
    openedId.current = null;
    setProblem(because);
    setPlaying(false);
    setOpened(null);
  };

  const openSaved = async (id: string) => {
    try {
      const saved = await openDance(id);
      if (!saved) return setProblem("video-gone");
      open({ id, video: saved.video, settings: saved.settings, isNew: false });
      await refresh();
      if (!dances?.find((dance) => dance.id === id)?.picture) await addPicture(id, saved.video, saved.duration);
    } catch (error) {
      console.warn("The dance can't be opened", error);
      if (openedId.current !== id) setProblem("video-gone");
    }
  };

  // Only a video that turned out to open is saved.
  const saveNew = async ({ id, video }: OpenedDance, duration: number) => {
    const result = await addDance(id, video, duration);
    if (result !== "saved") {
      if (openedId.current === id) setProblem(result);
      return;
    }
    try {
      await refresh();
      await addPicture(id, video, duration);
    } catch (error) {
      // The dance itself is safe, and the next time it opens this is tried again.
      console.warn("The dance has no picture yet", error);
    }
  };

  // It has its own address for the video, so it can finish after the dancer has left the dance.
  const addPicture = async (id: string, video: Blob, duration: number) => {
    const url = URL.createObjectURL(video);
    const maker = openPictureMaker(url, LIST_PICTURE_HEIGHT);
    // The beginning is often black, or shows nobody yet.
    const picture = await maker.at(duration / 2 || 1);
    maker.close();
    URL.revokeObjectURL(url);
    if (!picture) return;
    await savePicture(id, picture);
    await refresh();
  };

  const pick = () => picker.current?.click();

  const message: ReactNode = problem && (
    <>
      {MESSAGES[problem][0]} <span className="inline-block">{MESSAGES[problem][1]}</span>
    </>
  );

  const hasDances = !!dances?.length;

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
          if (file) open({ id: crypto.randomUUID(), video: file, settings: NEW_DANCE, isNew: true });
          // Lets the same file be picked again after a failure.
          event.target.value = "";
        }}
      />

      {opened ? (
        <Player
          key={opened.videoUrl}
          videoUrl={opened.videoUrl}
          settings={opened.settings}
          playing={playing}
          message={message}
          onOpened={(duration) => opened.isNew && void saveNew(opened, duration)}
          onSettingsChange={(settings) => {
            saveSettings(opened.id, settings).catch((error) => console.warn("The settings can't be saved", error));
          }}
          onPlayingChange={setPlaying}
          onFail={() => showDances(opened.isNew ? "cant-open" : "video-gone")}
          onShowDances={() => showDances()}
        />
      ) : guideOpen ? (
        <SaveGuide onBack={() => setGuideOpen(false)} onPick={pick} />
      ) : (
        dances && (
          <div className="start-screen">
            {hasDances ? (
              <div className="-mb-12 flex min-h-0 flex-1 flex-col beside:mb-0 beside:flex-2">
                <h1 className="shout text-[min(16vw,9dvh)] beside:text-[min(16dvh,7vw)]">Your dances</h1>
                <p className="pt-3 pb-4 text-quiet short:pt-2 short:pb-2">
                  Your videos stay on this phone. <span className="inline-block">They’re never uploaded.</span>
                </p>
                <div className="min-h-0 flex-1 overflow-y-auto rounded-t-tile pb-10 beside:pb-0">
                  <DanceList dances={dances} onOpen={(id) => void openSaved(id)} onChanged={refresh} />
                </div>
              </div>
            ) : (
              <div className="beside:w-min">
                <h1 className="shout text-[min(38vw,18dvh)] beside:text-[min(32dvh,16.5vw)]">
                  Run it <br />
                  back
                </h1>
                <p className="pt-5 text-lg text-quiet short:pt-3">
                  Use a video saved on your phone. <span className="inline-block">It’s never uploaded.</span>
                </p>
              </div>
            )}
            <div
              className={`flex w-full flex-col sm:max-w-md beside:max-w-none ${hasDances ? "shrink-0" : "min-h-0 flex-1 beside:mt-0!"}`}
            >
              {message && (
                <p role="alert" className={`text-lg font-semibold ${hasDances ? "relative z-1 -mx-4 bg-page px-4 py-3" : "pb-3"}`}>
                  {message}
                </p>
              )}
              {!hasDances && <Count className="-mb-12 min-h-0 flex-1 max-sm:-mx-2 short:-mb-8" />}
              <div className={`sheet relative flex shrink-0 flex-col ${hasDances ? "" : "pt-16! short:pt-11!"}`}>
                <button type="button" onClick={pick} className="main-button">
                  Choose a video
                </button>
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="mt-2 min-h-12 self-start text-left font-semibold underline decoration-2 underline-offset-4"
                >
                  Save one from TikTok or Instagram
                </button>
              </div>
            </div>
          </div>
        )
      )}
    </main>
  );
}
