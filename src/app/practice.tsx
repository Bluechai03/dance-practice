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
import { markGuideSeen, wasGuideSeen } from "@/lib/guide-seen";
import { pictureOf } from "@/lib/picture-maker";
import { fetchSampleDance } from "@/lib/sample-dance";
import { useWakeLock } from "@/lib/use-wake-lock";
import type { DanceTile } from "./dance-list";
import { GuideCard, guidePart } from "./guide";
import { Player } from "./player";
import { SaveGuide } from "./save-guide";
import { DancesScreen, FirstScreen, WelcomeScreen } from "./start-screens";

// How long the message stays on an open video, in milliseconds.
const MESSAGE_STAYS = 6000;
// How long a slow connection gets to bring the sample dance, in milliseconds.
const SAMPLE_GIVES_UP_AFTER = 30_000;

// What can go wrong, and what to do about it. The second part stays on one line.
const MESSAGES = {
  "cant-open": ["That video can’t be opened.", "Try another one."],
  "no-sample": ["The sample can’t be opened.", "Try again, or choose a video."],
  "no-room": ["There’s no room on this phone to save this dance.", "You can still practise it now."],
  failed: ["This dance can’t be saved here.", "You can still practise it now."],
  // For a dancer who has gone back to the list by then.
  "not-saved": ["That dance wasn’t saved.", "Open it to try again."],
  "cant-read": ["Your saved dances can’t be shown.", "Try opening the app again."],
  "video-gone": ["This dance’s video can’t be opened.", "Choose it again as a new dance."],
};
type Problem = keyof typeof MESSAGES;

// A dance on the practice screen. A new one isn't in the list until it has been saved. The sample is never saved, and
// opens fresh each time.
type OpenedDance = { id: string; video: Blob; videoUrl: string; settings: Settings; isSample?: boolean };
// A dance from this visit that isn't in the phone's storage, or not yet.
type UnsavedDance = DanceTile & { video: Blob };

// The whole app: the list of dances, and the practice screen for the one that is open. Videos are read straight from
// the phone, kept there, and never uploaded.
export function Practice() {
  const picker = useRef<HTMLInputElement>(null);
  // Null until the phone's storage has been read, so a returning dancer never sees the screen for a new one.
  const [dances, setDances] = useState<ListedDance[] | null>(null);
  const [unsaved, setUnsaved] = useState<UnsavedDance[]>([]);
  // What was set in this visit, for a dance that is opened or saved after that.
  const latestSettings = useRef(new Map<string, Settings>());
  const [opened, setOpened] = useState<OpenedDance | null>(null);
  // The one that is open now, for work that finishes later.
  const openedId = useRef<string>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  // The browser's own word for why saving failed. It helps to find out what a phone did.
  const [reason, setReason] = useState<string | null>(null);
  // The sample dance on its way, if it was asked for.
  const sampleRequest = useRef<AbortController>(null);
  const [sampleOpening, setSampleOpening] = useState<"guide" | "sample" | null>(null);
  // The guide through the practice screen: its first screen, or the step that shows on the sample dance.
  const [guide, setGuide] = useState<"welcome" | number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [saveGuideOpen, setSaveGuideOpen] = useState(false);
  useWakeLock(playing);

  const refresh = async () => setDances(await listDances());
  useEffect(() => {
    listDances()
      .then((saved) => {
        // Someone with saved dances knows the app already.
        if (!saved.length && !wasGuideSeen()) setGuide("welcome");
        return saved;
      })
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

  const forgetSample = () => {
    sampleRequest.current?.abort();
    sampleRequest.current = null;
    setSampleOpening(null);
  };

  const open = (dance: Omit<OpenedDance, "videoUrl">) => {
    forgetSample();
    openedId.current = dance.id;
    setProblem(null);
    setPlaying(false);
    setSaveGuideOpen(false);
    setGuide(null);
    setOpened({ ...dance, videoUrl: URL.createObjectURL(dance.video) });
  };

  const showDances = (because: Problem | null = null) => {
    openedId.current = null;
    setProblem(because);
    setPlaying(false);
    setGuide(null);
    setOpened(null);
  };

  const openSample = async (purpose: "guide" | "sample") => {
    if (sampleRequest.current) return;
    const request = new AbortController();
    sampleRequest.current = request;
    setProblem(null);
    setSampleOpening(purpose);
    const timer = setTimeout(() => request.abort(), SAMPLE_GIVES_UP_AFTER);
    const video = await fetchSampleDance(request.signal);
    clearTimeout(timer);
    // The dancer chose something else in the meantime.
    if (sampleRequest.current !== request) return;
    forgetSample();
    if (!video) return showDances("no-sample");
    open({ id: crypto.randomUUID(), video, settings: NEW_DANCE_SETTINGS, isSample: true });
    if (purpose === "sample") return;
    markGuideSeen();
    setGuide(0);
  };

  const openFromList = async (id: string) => {
    const inMemory = unsaved.find((dance) => dance.id === id);
    if (inMemory) return open({ id, video: inMemory.video, settings: latestSettings.current.get(id) ?? NEW_DANCE_SETTINGS });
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
    try {
      await markUsed(id);
      await refresh();
      const picture = hasPicture ? null : await pictureOf(saved.video, saved.duration);
      if (!picture) return;
      await savePicture(id, picture);
      await refresh();
    } catch (error) {
      // The dance itself is open and safe, and this is tried again the next time it opens.
      console.warn("The list of dances isn't up to date", error);
    }
  };

  const changeUnsaved = (id: string, changes: Partial<UnsavedDance>) =>
    setUnsaved((all) => all.map((dance) => (dance.id === id ? { ...dance, ...changes } : dance)));

  // Only a video that turned out to open is saved. Until that has worked, the list shows it from memory, so it's there
  // whatever the phone's storage does. Opening one that wasn't saved tries again.
  const saveNew = async ({ id, video }: OpenedDance, duration: number) => {
    const before = unsaved.find((dance) => dance.id === id);
    if (before?.state === "Saving…") return;
    if (before) changeUnsaved(id, { state: "Saving…" });
    else setUnsaved((all) => [{ id, name: "New dance", video, picture: null, state: "Saving…" }, ...all]);
    const making = before?.picture ? Promise.resolve(before.picture) : pictureOf(video, duration);
    void making.then((picture) => changeUnsaved(id, { picture }));

    const fail = (problem: Problem, reason: string | null) => {
      changeUnsaved(id, { state: "Not saved" });
      setReason(reason);
      setProblem(openedId.current === id ? problem : "not-saved");
    };
    const saved = await addDance(id, video, duration);
    if (saved.result !== "saved") return fail(saved.result, saved.result === "failed" ? saved.reason : null);
    try {
      const settings = latestSettings.current.get(id);
      if (settings) await saveSettings(id, settings);
      const picture = await making;
      if (picture) await savePicture(id, picture);
      await refresh();
      setUnsaved((all) => all.filter((dance) => dance.id !== id));
    } catch (error) {
      console.warn("The saved dance can't be read back", error);
      fail("failed", error instanceof Error ? error.name : null);
    }
  };

  const pick = () => picker.current?.click();

  const message: ReactNode = problem && (
    <>
      {MESSAGES[problem][0]} <span className="inline-block">{MESSAGES[problem][1]}</span>
      {(problem === "failed" || problem === "not-saved") && reason && ` (${reason})`}
    </>
  );

  const isSaved = !!dances?.some((dance) => dance.id === opened?.id);
  // For a moment, a dance that was just saved is in both.
  const tiles: DanceTile[] = [...unsaved, ...(dances ?? []).filter(({ id }) => !unsaved.some((dance) => dance.id === id))];
  const showSaveGuide = () => {
    forgetSample();
    setSaveGuideOpen(true);
  };
  const skipGuide = () => {
    forgetSample();
    markGuideSeen();
    setGuide(null);
  };
  const actions = {
    message,
    opening: sampleOpening,
    onPick: pick,
    onSaveGuide: showSaveGuide,
    onGuide: () => void openSample("guide"),
  };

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
          guide={
            typeof guide === "number"
              ? { part: guidePart(guide), card: <GuideCard step={guide} onStep={setGuide} onSkip={() => showDances()} onFinish={() => setGuide(null)} /> }
              : undefined
          }
          onOpened={(duration) => !isSaved && !opened.isSample && void saveNew(opened, duration)}
          onSettingsChange={async (settings) => {
            if (opened.isSample) return;
            latestSettings.current.set(opened.id, settings);
            return saveSettings(opened.id, settings);
          }}
          onPlayingChange={setPlaying}
          onFail={() => {
            setUnsaved((all) => all.filter((dance) => dance.id !== opened.id));
            showDances(opened.isSample ? "no-sample" : isSaved ? "video-gone" : "cant-open");
          }}
          onShowDances={() => showDances()}
        />
      ) : saveGuideOpen ? (
        <SaveGuide onBack={() => setSaveGuideOpen(false)} onPick={pick} />
      ) : dances && tiles.length ? (
        <DancesScreen dances={tiles} onOpen={(id) => void openFromList(id)} onChanged={refresh} {...actions} />
      ) : guide === "welcome" ? (
        <WelcomeScreen opening={sampleOpening !== null} onStart={() => void openSample("guide")} onSkip={skipGuide} />
      ) : (
        dances && <FirstScreen onSample={() => void openSample("sample")} {...actions} />
      )}
    </main>
  );
}
