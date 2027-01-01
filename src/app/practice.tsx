"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  addDance,
  listDances,
  markUsed,
  NEW_DANCE_SETTINGS,
  openDance,
  savePicture,
  saveSettings,
  type ListedDance,
  type Settings,
} from "@/lib/dance-store";
import { openPictureMaker } from "@/lib/picture-maker";
import { useWakeLock } from "@/lib/use-wake-lock";
import { Player } from "./player";
import { SaveGuide } from "./save-guide";
import { DancesScreen, FirstScreen } from "./start-screens";

// How long the message stays on an open video, in milliseconds.
const MESSAGE_STAYS = 6000;
// The height of a picture in the list, in pixels. Sharp at the size a phone shows it.
const LIST_PICTURE_HEIGHT = 640;

// What can go wrong, and what to do about it. The second part stays on one line.
const MESSAGES = {
  "cant-open": ["That video can’t be opened.", "Try another one."],
  "no-room": ["There’s no room on this phone to save this dance.", "You can still practise it now."],
  failed: ["This dance can’t be saved here.", "You can still practise it now."],
  // For a dancer who has gone back to the list by then.
  "not-saved": ["That dance wasn’t saved.", "There may be no room on this phone."],
  "cant-read": ["Your saved dances can’t be shown.", "Try opening the app again."],
  "video-gone": ["This dance’s video can’t be opened.", "Choose it again as a new dance."],
};
type Problem = keyof typeof MESSAGES;

// A dance on the practice screen. A new one isn't in the list until it has been saved.
type OpenedDance = { id: string; video: Blob; videoUrl: string; settings: Settings };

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
  // The browser's own word for why saving failed. It helps to find out what a phone did.
  const [reason, setReason] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  useWakeLock(playing);

  const refresh = async () => setDances(await listDances());
  useEffect(() => {
    listDances()
      .catch((error) => {
        // A video can still be opened.
        console.warn("The saved dances can't be read", error);
        setProblem("cant-read");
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
    openedId.current = id;
    const saved = await openDance(id).catch((error) => {
      console.warn("The dance can't be opened", error);
      return null;
    });
    // The dancer chose something else in the meantime.
    if (openedId.current !== id) return;
    if (!saved) return showDances("video-gone");
    open({ id, video: saved.video, settings: saved.settings });
    const hasPicture = dances?.find((dance) => dance.id === id)?.picture;
    await finishing(async () => {
      await markUsed(id);
      await refresh();
      if (!hasPicture) await addPicture(id, saved.video, saved.duration);
    });
  };

  // Only a video that turned out to open is saved.
  const saveNew = async ({ id, video }: OpenedDance, duration: number) => {
    const saved = await addDance(id, video, duration);
    // A large video takes a while, and the dancer may have left it by now.
    if (saved.result !== "saved") {
      setReason(saved.result === "failed" ? saved.reason : null);
      return setProblem(openedId.current === id ? saved.result : "not-saved");
    }
    await finishing(async () => {
      await refresh();
      await addPicture(id, video, duration);
    });
  };

  // The dance itself is open and safe, so the dancer isn't bothered when this fails. A missing picture is tried again
  // the next time the dance opens.
  const finishing = (work: () => Promise<void>) =>
    work().catch((error) => console.warn("The list of dances isn't up to date", error));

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
      {problem === "failed" && reason && ` (${reason})`}
    </>
  );

  const isSaved = !!dances?.some((dance) => dance.id === opened?.id);
  const actions = { onPick: pick, onGuide: () => setGuideOpen(true) };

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
          if (file) open({ id: crypto.randomUUID(), video: file, settings: NEW_DANCE_SETTINGS });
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
          onOpened={(duration) => !isSaved && void saveNew(opened, duration)}
          onSettingsChange={(settings) => saveSettings(opened.id, settings)}
          onPlayingChange={setPlaying}
          onFail={() => showDances(isSaved ? "video-gone" : "cant-open")}
          onShowDances={() => showDances()}
        />
      ) : guideOpen ? (
        <SaveGuide onBack={() => setGuideOpen(false)} onPick={pick} />
      ) : dances?.length ? (
        <DancesScreen dances={dances} onOpen={(id) => void openSaved(id)} onChanged={refresh} message={message} {...actions} />
      ) : (
        dances && <FirstScreen message={message} {...actions} />
      )}
    </main>
  );
}
