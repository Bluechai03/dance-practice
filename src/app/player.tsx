"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Settings } from "@/lib/dance-store";
import { eightCountAt, oneIsAt, snapLoop, stops, type Count } from "@/lib/eight-counts";
import { placeOn, type Look } from "@/lib/look";
import { newLoop, nudgeHandle, type Handle, type Loop } from "@/lib/loop";
import { createPlayback, type Playback } from "@/lib/playback";
import { CountNumber, CountPanel } from "./count-panel";
import { Filmstrip } from "./filmstrip";
import { Glow } from "./glow";
import type { GuidePart } from "./guide";
import { DancesIcon, EightCountIcon, FullViewIcon, LoopIcon, MirrorIcon, OriginalIcon, PauseIcon, PlayIcon, SaveIcon } from "./icons";
import { LoopEnds } from "./loop-ends";
import { SavePanel } from "./save-panel";
import { ExactSpeed, QuickSpeeds } from "./speed";
import { Tool } from "./tool";
import { useMusic } from "./use-music";
import { useSaveChanges } from "./use-save-changes";

// A dance from TikTok or Instagram is much taller than wide, so the controls go beside it. From about square,
// a video is bigger with the controls under it.
const WIDE = 0.85;

type PlayerProps = {
  videoUrl: string;
  playing: boolean;
  // How the dancer left this dance. Read only once.
  settings: Settings;
  // Something the dancer has to know now.
  message: ReactNode;
  // The guide for new dancers: the part of the screen it talks about, and its card, which lies on the video.
  guide?: { part: GuidePart; card: ReactNode };
  // The video can be shown. Its length is in seconds, or 0 when it doesn't say.
  onOpened: (duration: number) => void;
  onSettingsChange: (settings: Settings) => Promise<void>;
  onPlayingChange: (playing: boolean) => void;
  onFail: () => void;
  onShowDances: () => void;
};

// Shows one video in full, inside the page, and plays it: play and pause, a filmstrip to
// find a moment, a loop to repeat a move, 8-counts, mirror, and speed. Only a short message ever covers the video, and
// the number to dance on once 8-counts are set. Where the controls go is decided by the `practice` grid in globals.css.
export function Player({
  videoUrl,
  settings,
  playing,
  message,
  guide,
  onOpened,
  onSettingsChange,
  onPlayingChange,
  onFail,
  onShowDances,
}: PlayerProps) {
  const video = useRef<HTMLVideoElement>(null);
  // What the dancer has set. It's kept while the original shows, so switching back brings it all back.
  const [chosenMirrored, setChosenMirrored] = useState(settings.mirrored);
  const [chosenSpeed, setChosenSpeed] = useState(settings.speed);
  // Kept while the loop is off, so turning it on brings it back. Null until the first one.
  const [chosenLoop, setChosenLoop] = useState<Loop | null>(settings.loop);
  const [looping, setLooping] = useState(settings.looping);
  const [count, setCount] = useState<Count | null>(settings.count ?? null);
  const [original, setOriginal] = useState(false);
  const chosen = useMemo(
    () => ({ mirrored: chosenMirrored, speed: chosenSpeed, loop: chosenLoop, looping, count }),
    [chosenMirrored, chosenSpeed, chosenLoop, looping, count],
  );
  useSaveChanges(chosen, onSettingsChange);
  const changed = chosenMirrored || chosenSpeed !== 1 || looping;

  // What the video does now.
  const mirrored = chosenMirrored && !original;
  const speed = original ? 1 : chosenSpeed;
  // Null while the whole video plays.
  const loop = looping && !original ? chosenLoop : null;

  // Using a control means the dancer wants their own settings again.
  const setMirrored = (value: boolean) => {
    setChosenMirrored(value);
    setOriginal(false);
  };
  const setSpeed = (value: number) => {
    setChosenSpeed(value);
    setOriginal(false);
  };
  const setLoop = (value: Loop) => {
    setChosenLoop(value);
    setLooping(true);
    setOriginal(false);
  };

  // Null until the video says, so the filmstrip's space can be kept for it.
  const [duration, setDuration] = useState<number | null>(null);

  // Width divided by height. Null until the video says.
  const [shape, setShape] = useState<number | null>(null);
  const exactButton = useRef<HTMLButtonElement>(null);
  const countButton = useRef<HTMLButtonElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const countNumber = useRef<HTMLParagraphElement>(null);
  // What takes the filmstrip's place. "tapping" is the 8-count panel while the dancer taps 1 to 8.
  const [panel, setPanel] = useState<"exact" | "count" | "tapping" | "save" | null>(null);
  const countOpen = panel === "count" || panel === "tapping";
  // The sound is read once the dancer has asked for 8-counts, and never just because a video was opened.
  const [countWanted, setCountWanted] = useState(false);
  const music = useMusic(videoUrl, countWanted);
  const [controlsHidden, setControlsHidden] = useState(false);

  // A panel that was opened for one step of the guide would cover the filmstrip in the next.
  const [guidedPart, setGuidedPart] = useState(guide?.part);
  if (guide?.part !== guidedPart) {
    setGuidedPart(guide?.part);
    setPanel(null);
  }
  // During the guide, only the part it talks about can be used. The video can always be played.
  const lit = (part: GuidePart | null) => {
    if (!guide) return {};
    return part === guide.part ? { "data-guide": "here" } : { "data-guide": "later", inert: true };
  };

  // Ready before the video can report anything.
  const playback = useRef<Playback>(null);
  useLayoutEffect(() => {
    const element = video.current;
    if (!element) return;
    // Keeps the song sounding like itself when it's slowed.
    element.preservesPitch = true;
    playback.current = createPlayback(element);
  }, []);
  useLayoutEffect(() => playback.current?.setSpeed(speed), [speed]);
  // Going back to the start of the loop would break off the taps.
  const repeats = panel === "tapping" ? null : loop;
  useLayoutEffect(() => playback.current?.setLoop(repeats), [repeats]);

  // The video's events aren't enough: they come only about four times a second, which would play the loop's end
  // late, and a phone can send them late or not at all, which would leave the button showing the wrong thing.
  const watch = useEffectEvent((now: number) => {
    if (!playback.current) return;
    playback.current.look(now);
    onPlayingChange(playback.current.isPlaying());
  });
  useEffect(() => {
    let frame = requestAnimationFrame(function look(now) {
      watch(now);
      frame = requestAnimationFrame(look);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const update = () => playback.current?.setAway(document.visibilityState === "hidden");
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  const toggleLoop = () => {
    if (loop) setLooping(false);
    // Until the video has opened, there's nothing to loop yet.
    else if (duration !== null) {
      // Without a known length, the loop takes its full 4 seconds. If the video ends sooner, it repeats from there.
      const now = video.current?.currentTime ?? 0;
      setLoop(chosenLoop ?? (count ? eightCountAt(now, stops(count, duration)) : newLoop(now, duration || Infinity)));
    }
  };

  const nudge = (handle: Handle, direction: "earlier" | "later") => {
    const element = video.current;
    if (!element || !loop || !duration) return;
    const nudged = nudgeHandle(loop, handle, direction, duration);
    setLoop(nudged);
    // Shows the moment that was chosen, unless that would interrupt the dancing.
    if (element.paused) element.currentTime = nudged[handle];
  };

  const changeCount = (value: Count | null) => {
    setCount(value);
    // A loop that was set before goes to the nearest 8-counts, also while it's off.
    if (value && chosenLoop && duration) setChosenLoop(snapLoop(chosenLoop, chosenLoop.start, stops(value, duration)));
  };

  const putOneAt = (beat: Count, moment: number) => {
    const found = oneIsAt(beat, moment);
    changeCount(found);
    const element = video.current;
    // Shows the moment that is now 1, unless that would interrupt the dancing. A hair before it, the number is 8.
    if (element?.paused) element.currentTime = Math.max(0, found.one);
  };

  // Closing something puts a keyboard user back on the button that opened it.
  const closePanel = () => {
    setPanel(null);
    (countOpen ? countButton : panel === "save" ? saveButton : exactButton).current?.focus();
  };
  const toggle = () => playback.current?.toggle();
  const play = () => {
    if (!playback.current?.isPlaying()) toggle();
  };
  const openSave = () => {
    // Playing and making a video at once is a lot for a phone.
    if (playback.current?.isPlaying()) toggle();
    setPanel("save");
  };
  const look: Look = { part: loop, mirrored, speed, count: original ? null : count };
  const setTapping = (tapping: boolean) => {
    setPanel(tapping ? "tapping" : "count");
    if (!tapping) return;
    // Now, and not when the screen is next drawn, or the video would first jump to the loop.
    playback.current?.setLoop(null);
    play();
  };
  const toggleControls = () => {
    // There's nothing to tap on while the controls are hidden, and the loop would stay off.
    if (panel === "tapping") setPanel("count");
    setControlsHidden(!controlsHidden);
  };

  return (
    <div
      className="practice"
      data-shape={shape === null ? "unknown" : shape > WIDE ? "wide" : "tall"}
      data-controls={controlsHidden ? "hidden" : "shown"}
      onKeyDown={(event) => event.key === "Escape" && setControlsHidden(false)}
      style={shape === null ? undefined : ({ "--shape": shape } as CSSProperties)}
    >
      {/* With the controls hidden, nothing but the video is drawn, so a slow computer can keep up with it. */}
      {!controlsHidden && <Glow video={video} mirrored={mirrored} />}
      <video
        ref={video}
        src={videoUrl}
        playsInline
        preload="auto"
        className={`size-full min-h-0 min-w-0 object-contain [grid-area:video] ${mirrored ? "-scale-x-100" : ""}`}
        onClick={toggle}
        onPlay={() => playback.current?.started()}
        onSeeking={() => playback.current?.moved()}
        // A loop nearly always jumps back before this.
        onEnded={() => playback.current?.ended(performance.now())}
        onLoadedMetadata={(event) => {
          // Some browsers play only the sound of a video they can't show.
          if (event.currentTarget.videoWidth === 0) return onFail();
          playback.current?.opened();
          setShape(event.currentTarget.videoWidth / event.currentTarget.videoHeight || null);
          // A few files don't say how long they are. They still play, without a filmstrip.
          const length = Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0;
          setDuration(length);
          // A frozen video is opened again, which isn't news.
          if (duration === null) onOpened(length);
        }}
        onError={onFail}
      />
      <div className="floats" data-playing={playing}>
        {/* There is nothing to compare until a setting has changed. */}
        {changed && (
          <Tool
            icon={<OriginalIcon />}
            label="Original"
            title="Switch between your settings and the original video"
            aria-pressed={original}
            onClick={() => setOriginal(!original)}
            {...lit(null)}
          />
        )}
        {/* The original is the video as it was made, without a count, unless the count is being set. */}
        {count && (!original || countOpen) && <CountNumber ref={countNumber} video={video} count={count} />}
        <Tool
          icon={<FullViewIcon leave={controlsHidden} />}
          label={controlsHidden ? "Show" : "Hide"}
          aria-label={controlsHidden ? "Show controls" : "Hide controls"}
          title={controlsHidden ? "Show the controls" : "Hide the controls and fill the screen"}
          onClick={toggleControls}
          {...lit(null)}
        />
      </div>
      {message && (
        <p
          role="alert"
          className="pointer-events-none z-1 m-3 self-end justify-self-center rounded-tile bg-page/90 px-4 py-3 text-center font-semibold [grid-area:video]"
        >
          {message}
        </p>
      )}
      {guide?.card}
      <div className="tools">
        <div className="tool-group flex-5 block-tools:flex-none">
          <Tool icon={<DancesIcon />} label="Dances" title="Go to your dances" onClick={onShowDances} {...lit(null)} />
          <Tool
            icon={<MirrorIcon />}
            label="Mirror"
            aria-pressed={mirrored}
            {...lit("mirror")}
            onClick={() => setMirrored(!mirrored)}
            className="aria-pressed:bg-on aria-pressed:text-on-ink"
          />
          <Tool
            icon={<LoopIcon />}
            label="Loop"
            title="Repeat one move"
            aria-pressed={loop !== null}
            {...lit("loop")}
            aria-disabled={duration === null}
            onClick={toggleLoop}
            className="aria-disabled:text-ink/40 aria-pressed:bg-loop aria-pressed:text-on-ink"
          />
          <Tool
            ref={countButton}
            icon={<EightCountIcon />}
            label="8-count"
            title="Split the dance into 8-counts"
            aria-expanded={countOpen}
            {...lit("count")}
            // Without a known length, there's no filmstrip to show them on.
            aria-disabled={!duration}
            onClick={() => {
              if (countOpen) return closePanel();
              if (!duration) return;
              setPanel("count");
              setCountWanted(true);
            }}
            className={`[font-stretch:88%] ${count ? "bg-on text-on-ink" : "aria-disabled:text-ink/40 aria-expanded:bg-panel"}`}
          />
          <Tool
            ref={saveButton}
            icon={<SaveIcon />}
            label="Save"
            title="Save a video of what you see"
            aria-expanded={panel === "save"}
            {...lit(null)}
            aria-disabled={duration === null}
            onClick={() => {
              if (panel === "save") closePanel();
              else if (duration !== null) openSave();
            }}
            className="aria-disabled:text-ink/40 aria-expanded:bg-panel"
          />
        </div>
        <QuickSpeeds
          {...lit("speed")}
          speed={speed}
          onChange={setSpeed}
          exactOpen={panel === "exact"}
          exactButton={exactButton}
          onExact={() => (panel === "exact" ? closePanel() : setPanel("exact"))}
        />
        <Tool
          icon={playing ? <PauseIcon /> : <PlayIcon />}
          label={playing ? "Pause" : "Play"}
          onClick={toggle}
          data-guide={guide?.part === "play" ? "here" : undefined}
          className="bg-action text-action-ink"
        />
      </div>
      <div className="dock">
        <div
          inert={panel !== null}
          data-guide={guide?.part === "filmstrip" ? "here" : undefined}
          className="h-full rounded-tile data-[guide=here]:-outline-offset-3!"
        >
          {!!duration && (
            <Filmstrip
              video={video}
              videoUrl={videoUrl}
              duration={duration}
              mirrored={mirrored}
              loop={loop}
              count={count}
              hidden={controlsHidden}
              onLoopChange={setLoop}
            >
              {loop && <LoopEnds loop={loop} duration={duration} onNudge={nudge} />}
            </Filmstrip>
          )}
        </div>
        {panel === "exact" && <ExactSpeed speed={speed} onChange={setSpeed} onClose={closePanel} />}
        {panel === "save" && (
          <SavePanel
            // Another setting makes another video.
            key={JSON.stringify(look)}
            videoUrl={videoUrl}
            look={look}
            seconds={duration ? ((loop?.end ?? duration) - (loop?.start ?? 0)) / speed : null}
            numberPlace={() =>
              video.current && countNumber.current && shape
                ? placeOn(video.current.getBoundingClientRect(), shape, countNumber.current.getBoundingClientRect())
                : null
            }
            onClose={closePanel}
          />
        )}
        {countOpen && (
          <CountPanel
            video={video}
            music={music}
            count={count}
            onChange={changeCount}
            onOneAt={putOneAt}
            tapping={panel === "tapping"}
            onTapping={setTapping}
            onPlay={play}
            onClose={closePanel}
          />
        )}
      </div>
    </div>
  );
}
