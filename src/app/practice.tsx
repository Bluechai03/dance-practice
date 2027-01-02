"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  addDance,
  forgetVideos,
  listDances,
  markUsed,
  NEW_DANCE_SETTINGS,
  openDance,
  restoreVideo,
  savePicture,
  saveSettings,
  type ListedDance,
  type Settings,
} from "@/lib/dance-store";
import { fitLoop } from "@/lib/loop";
import { askToKeepStorage, keepForOffline, phoneBrowser } from "@/lib/phone";
import { pictureOf } from "@/lib/picture-maker";
import { fetchSampleDance } from "@/lib/sample-dance";
import { markSeen, wasSeen } from "@/lib/seen";
import { useWakeLock } from "@/lib/use-wake-lock";
import type { DanceTile } from "./dance-list";
import { GuideCard, guidePart } from "./guide";
import { HomeScreen } from "./home-screen";
import { MissingVideo } from "./missing-video";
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
  "cant-open-saved": ["This dance can’t be opened.", "Try again."],
};
type Problem = keyof typeof MESSAGES;

// A dance on the practice screen. A new one isn't in the list until it has been saved. The sample is never saved, and
// opens fresh each time. A restoring one is a saved dance with a video that was just picked for it.
type OpenedDance = {
  id: string;
  video: Blob;
  videoUrl: string;
  settings: Settings;
  isSample?: boolean;
  restoring?: boolean;
};
// A saved dance whose video the phone no longer has.
type MissingDance = { id: string; name: string; duration: number; settings: Settings };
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
  // The suggestion to add the app to this kind of phone's Home Screen, while it shows.
  const [suggesting, setSuggesting] = useState<ReturnType<typeof phoneBrowser>>(null);
  const [missing, setMissing] = useState<MissingDance | null>(null);
  useWakeLock(playing);

  const refresh = async () => setDances(await listDances());
  useEffect(() => {
    keepForOffline();
    const forgetting =
      process.env.CAN_FORGET_VIDEOS && location.search === "?forget-videos"
        ? forgetVideos().then(() => history.replaceState(null, "", "/"))
        : Promise.resolve();
    forgetting
      .then(listDances)
      .then((saved) => {
        // Someone with saved dances knows the app already.
        if (!saved.length && !wasSeen("guide-seen")) setGuide("welcome");
        // An app on the Home Screen may get a yes that its browser didn't.
        if (saved.length) askToKeepStorage();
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
    setSuggesting(null);
    setMissing(null);
    setGuide(null);
    setOpened({ ...dance, videoUrl: URL.createObjectURL(dance.video) });
  };

  const showDances = (because: Problem | null = null) => {
    openedId.current = null;
    setProblem(because);
    setPlaying(false);
    setGuide(null);
    setMissing(null);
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
    markSeen("guide-seen");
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
    if (!saved) return showDances("cant-open-saved");
    const { video, duration, settings } = saved;
    if (!video) return showMissing({ id, duration, settings });
    open({ id, video, settings });
    const hasPicture = dances?.find((dance) => dance.id === id)?.picture;
    try {
      await markUsed(id);
      await refresh();
      const picture = hasPicture ? null : await pictureOf(video, duration);
      if (!picture) return;
      await savePicture(id, picture);
      await refresh();
    } catch (error) {
      // The dance itself is open and safe, and this is tried again the next time it opens.
      console.warn("The list of dances isn't up to date", error);
    }
  };

  const showMissing = (dance: Omit<MissingDance, "name">, because: Problem | null = null) => {
    const name = dances?.find(({ id }) => id === dance.id)?.name ?? "This dance";
    showDances(because);
    openedId.current = dance.id;
    setMissing({ ...dance, name });
  };

  // The phone has the video but can't play it. Picking it again helps there too.
  const replaceVideo = async (id: string) => {
    const saved = await openDance(id).catch(() => null);
    if (openedId.current !== id) return;
    if (!saved) return showDances("cant-open-saved");
    showMissing({ id, duration: saved.duration, settings: saved.settings }, "cant-open");
  };

  // Carries on with a video picked for a dance that lost its own. It's saved once it turns out to play.
  const restore = ({ id, settings }: MissingDance, video: File, length: number) => {
    const fitted = length && settings.loop ? { ...settings, loop: fitLoop(settings.loop, length) } : settings;
    latestSettings.current.set(id, fitted);
    open({ id, video, settings: fitted, restoring: true });
  };

  const changeUnsaved = (id: string, changes: Partial<UnsavedDance>) =>
    setUnsaved((all) => all.map((dance) => (dance.id === id ? { ...dance, ...changes } : dance)));

  // Only a video that turned out to open is saved. Until that has worked, the list shows it from memory, so it's there
  // whatever the phone's storage does. Opening one that wasn't saved tries again.
  const save = async ({ id, video }: OpenedDance, duration: number) => {
    const before = unsaved.find((dance) => dance.id === id);
    if (before?.state === "Saving…") return;
    if (before) changeUnsaved(id, { state: "Saving…" });
    const known = dances?.find((dance) => dance.id === id);
    if (!before) {
      const name = known?.name ?? "New dance";
      setUnsaved((all) => [{ id, name, video, picture: known?.picture ?? null, state: "Saving…" }, ...all]);
    }
    const making = before?.picture ? Promise.resolve(before.picture) : pictureOf(video, duration);
    void making.then((picture) => changeUnsaved(id, { picture }));

    const fail = (problem: Problem, reason: string | null) => {
      changeUnsaved(id, { state: "Not saved" });
      setReason(reason);
      setProblem(openedId.current === id ? problem : "not-saved");
    };
    // A dance that is in the list already only needs its video again.
    const saved = await (known ? restoreVideo : addDance)(id, video, duration);
    if (saved.result !== "saved") return fail(saved.result, saved.result === "failed" ? saved.reason : null);
    try {
      const settings = latestSettings.current.get(id);
      if (settings) await saveSettings(id, settings);
      const picture = await making;
      if (picture) await savePicture(id, picture);
      await refresh();
      setUnsaved((all) => all.filter((dance) => dance.id !== id));
      askToKeepStorage();
    } catch (error) {
      console.warn("The saved dance can't be read back", error);
      fail("failed", error instanceof Error ? error.name : null);
    }
  };

  // Before the first dance is added in a phone's browser, the Home Screen is suggested.
  const pick = () => {
    const phone = !dances?.length && !unsaved.length && !wasSeen("home-screen-seen") ? phoneBrowser() : null;
    if (!phone) return picker.current?.click();
    forgetSample();
    setSuggesting(phone);
  };
  const skipSuggestion = () => {
    markSeen("home-screen-seen");
    setSuggesting(null);
    picker.current?.click();
  };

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
    markSeen("guide-seen");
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
          onOpened={(duration) => {
            const unsavedStill = !isSaved || opened.restoring || unsaved.some(({ id }) => id === opened.id);
            if (unsavedStill && !opened.isSample) void save(opened, duration);
          }}
          onSettingsChange={async (settings) => {
            if (opened.isSample) return;
            latestSettings.current.set(opened.id, settings);
            return saveSettings(opened.id, settings);
          }}
          onPlayingChange={setPlaying}
          onFail={() => {
            setUnsaved((all) => all.filter((dance) => dance.id !== opened.id));
            if (isSaved) return void replaceVideo(opened.id);
            showDances(opened.isSample ? "no-sample" : "cant-open");
          }}
          onShowDances={() => showDances()}
        />
      ) : suggesting ? (
        <HomeScreen phone={suggesting} onBack={() => setSuggesting(null)} onSkip={skipSuggestion} />
      ) : missing ? (
        <MissingVideo
          key={missing.id}
          name={missing.name}
          duration={missing.duration}
          message={message}
          onPicked={(video, length) => restore(missing, video, length)}
          onBack={() => showDances()}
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
