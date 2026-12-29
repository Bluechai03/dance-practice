"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { newLoop, nudgeHandle, type Handle, type Loop } from "@/lib/loop";
import { createPlayback, type Playback } from "@/lib/playback";
import { Filmstrip } from "./filmstrip";
import { Glow } from "./glow";
import { ChangeVideoIcon, FullViewIcon, LoopIcon, MirrorIcon, OriginalIcon, PauseIcon, PlayIcon } from "./icons";
import { LoopEnds } from "./loop-ends";
import { ExactSpeed, QuickSpeeds } from "./speed";
import { Tool } from "./tool";

// A dance from TikTok or Instagram is much taller than wide, so the controls go beside it. From about square,
// a video is bigger with the controls under it.
const WIDE = 0.85;

type PlayerProps = {
  videoUrl: string;
  playing: boolean;
  // Another video was picked and can't be opened, so this one stays.
  pickFailed: boolean;
  onPlayingChange: (playing: boolean) => void;
  onFail: () => void;
  onPickAnother: () => void;
};

// Shows one video in full, inside the page, and plays it: play and pause, a filmstrip to
// find a moment, a loop to repeat a move, mirror, and speed. Only a short message ever covers the video. Where the controls
// go is decided by the `practice` grid in globals.css.
export function Player({ videoUrl, playing, pickFailed, onPlayingChange, onFail, onPickAnother }: PlayerProps) {
  const video = useRef<HTMLVideoElement>(null);
  // What the dancer has set. It's kept while the original shows, so switching back brings it all back.
  const [chosenMirrored, setChosenMirrored] = useState(false);
  const [chosenSpeed, setChosenSpeed] = useState(1);
  // Kept while the loop is off, so turning it on brings it back. Null until the first one.
  const [chosenLoop, setChosenLoop] = useState<Loop | null>(null);
  const [looping, setLooping] = useState(false);
  const [original, setOriginal] = useState(false);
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
  const [exactOpen, setExactOpen] = useState(false);
  const [controlsHidden, setControlsHidden] = useState(false);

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
  useLayoutEffect(() => playback.current?.setLoop(loop), [loop]);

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
      setLoop(chosenLoop ?? newLoop(video.current?.currentTime ?? 0, duration || Infinity));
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

  // Closing something puts a keyboard user back on the button that opened it.
  const closeExact = () => {
    setExactOpen(false);
    exactButton.current?.focus();
  };
  const toggle = () => playback.current?.toggle();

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
          if (event.currentTarget.videoWidth === 0) onFail();
          else playback.current?.opened();
          setShape(event.currentTarget.videoWidth / event.currentTarget.videoHeight || null);
          // A few files don't say how long they are. They still play, without a filmstrip.
          setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0);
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
          />
        )}
        <Tool
          icon={<FullViewIcon leave={controlsHidden} />}
          label={controlsHidden ? "Show" : "Hide"}
          aria-label={controlsHidden ? "Show controls" : "Hide controls"}
          title={controlsHidden ? "Show the controls" : "Hide the controls and fill the screen"}
          onClick={() => setControlsHidden(!controlsHidden)}
        />
      </div>
      {pickFailed && (
        <p
          role="alert"
          className="pointer-events-none z-1 m-3 self-end justify-self-center rounded-tile bg-page/90 px-4 py-3 text-center font-semibold [grid-area:video]"
        >
          That video can’t be opened. <span className="inline-block">Try another one.</span>
        </p>
      )}
      <div className="tools">
        <div className="tool-group flex-3 block-tools:flex-none">
          <Tool icon={<ChangeVideoIcon />} label="Change" aria-label="Change video" title="Change video" onClick={onPickAnother} />
          <Tool
            icon={<MirrorIcon />}
            label="Mirror"
            aria-pressed={mirrored}
            onClick={() => setMirrored(!mirrored)}
            className="aria-pressed:bg-on aria-pressed:text-on-ink"
          />
          <Tool
            icon={<LoopIcon />}
            label="Loop"
            title="Repeat one move"
            aria-pressed={loop !== null}
            aria-disabled={duration === null}
            onClick={toggleLoop}
            className="aria-disabled:text-ink/40 aria-pressed:bg-loop aria-pressed:text-on-ink"
          />
        </div>
        <QuickSpeeds
          speed={speed}
          onChange={setSpeed}
          exactOpen={exactOpen}
          exactButton={exactButton}
          onExact={() => (exactOpen ? closeExact() : setExactOpen(true))}
        />
        <Tool
          icon={playing ? <PauseIcon /> : <PlayIcon />}
          label={playing ? "Pause" : "Play"}
          onClick={toggle}
          className="bg-action text-action-ink"
        />
      </div>
      <div className="dock">
        <div inert={exactOpen} className="h-full">
          {!!duration && (
            <Filmstrip
              video={video}
              videoUrl={videoUrl}
              duration={duration}
              mirrored={mirrored}
              loop={loop}
              hidden={controlsHidden}
              onLoopChange={setLoop}
            >
              {loop && <LoopEnds loop={loop} duration={duration} onNudge={nudge} />}
            </Filmstrip>
          )}
        </div>
        {exactOpen && <ExactSpeed speed={speed} onChange={setSpeed} onClose={closeExact} />}
      </div>
    </div>
  );
}
