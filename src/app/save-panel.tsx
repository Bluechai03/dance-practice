import { useEffect, useEffectEvent, useRef, useState } from "react";
import { clock } from "@/lib/clock";
import type { Exported } from "@/lib/export-video";
import type { Look, NumberPlace } from "@/lib/look";
import { useWakeLock } from "@/lib/use-wake-lock";

type SavePanelProps = {
  videoUrl: string;
  look: Look;
  // Null when the video doesn't say how long it is.
  seconds: number | null;
  // Asked for once, when the video is about to be made.
  numberPlace: () => NumberPlace | null;
  onClose: () => void;
};

type State = { step: "making" } | { step: "failed" } | (Exported & { step: "ready"; url: string });

const settings = ({ part, mirrored, speed, count }: Look) =>
  [part ? "your loop" : "the whole video", speed !== 1 && `at ${speed}×`, mirrored && "mirrored", count && "with the count"]
    .filter(Boolean)
    .join(", ");

// On a phone, the share menu is the way to Photos. On a computer, a download is what people expect.
const canShare = (file: File) => matchMedia("(pointer: coarse)").matches && !!navigator.canShare?.({ files: [file] });

// Makes a video of what the dancer sees, and hands it over. It takes the filmstrip's place while it's open. The making
// starts by itself; saving needs a tap of its own, because a phone opens its share menu only right after one.
// To make another video after a setting has changed, give it another `key`.
export function SavePanel({ videoUrl, look, seconds, numberPlace, onClose }: SavePanelProps) {
  const [state, setState] = useState<State>({ step: "making" });
  const [attempt, setAttempt] = useState(0);
  // A phone that goes to sleep stops making the video.
  useWakeLock(state.step === "making");
  const bar = useRef<HTMLProgressElement>(null);

  const make = useEffectEvent(async (signal: AbortSignal) => {
    try {
      // Only fetched now, because most visits don't need it.
      const { exportVideo } = await import("@/lib/export-video");
      const made = await exportVideo(videoUrl, {
        look,
        place: numberPlace(),
        signal,
        onProgress: (done) => {
          if (bar.current) bar.current.value = done;
        },
      });
      if (!signal.aborted) setState({ step: "ready", url: URL.createObjectURL(made.file), ...made });
    } catch (error) {
      if (signal.aborted) return;
      console.warn("The video can't be made", error);
      setState({ step: "failed" });
    }
  });
  useEffect(() => {
    const stop = new AbortController();
    void make(stop.signal);
    return () => stop.abort();
  }, [attempt]);

  const madeUrl = state.step === "ready" ? state.url : null;
  useEffect(() => {
    if (madeUrl) return () => URL.revokeObjectURL(madeUrl);
  }, [madeUrl]);

  const download = (url: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = "dance.mp4";
    link.click();
  };
  const save = async ({ file, url }: Exported & { url: string }) => {
    if (!canShare(file)) return download(url);
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      // Closing the share menu is fine, and the video is still here to save.
      if (!(error instanceof DOMException && error.name === "AbortError")) download(url);
    }
  };

  const button = "tool min-h-11! max-h-none rounded-tile px-3 -outline-offset-3";
  const message = {
    making: `Making a video of ${settings(look)}…`,
    failed: "This video can’t be made here.",
    ready: state.step === "ready" && state.lostSound ? "Ready, but without sound. This browser can’t copy it." : "Your video is ready.",
  }[state.step];

  return (
    <div
      role="group"
      aria-label="Save"
      className="absolute inset-0 z-2 flex flex-col gap-1 bg-page p-[inherit] pr-[max(--spacing(1.5),env(safe-area-inset-right))]"
      onKeyDown={(event) => event.key === "Escape" && onClose()}
    >
      <div className="flex flex-1 items-stretch gap-1.5">
        <p role="status" className="flex min-w-0 flex-1 items-center text-sm leading-tight font-medium [font-stretch:88%]">
          <span>{message}</span>
        </p>
        <button type="button" autoFocus onClick={onClose} className={`${button} flex-none bg-panel text-sm`}>
          {state.step === "ready" ? "Done" : "Cancel"}
        </button>
      </div>
      <div className="flex flex-1 items-stretch">
        {state.step === "making" && (
          <progress ref={bar} max={1} value={0} aria-label="How much is done" className="making m-auto h-2 w-full" />
        )}
        {state.step === "failed" && (
          <button
            type="button"
            onClick={() => {
              setState({ step: "making" });
              setAttempt(attempt + 1);
            }}
            className={`${button} bg-panel`}
          >
            Try again
          </button>
        )}
        {state.step === "ready" && (
          <button type="button" onClick={() => void save(state)} className={`${button} bg-action font-bold text-action-ink`}>
            Save video{seconds ? ` · ${clock(seconds)}` : ""}
          </button>
        )}
      </div>
    </div>
  );
}
