import { useRef, useState, type ReactNode } from "react";
import { lengthOf } from "@/lib/picture-maker";

// Videos of the same dance differ by less than this, in seconds.
const SAME_LENGTH = 0.5;

const inSeconds = (length: number) => `${Math.round(length * 10) / 10} seconds`;

type MissingVideoProps = {
  name: string;
  // The length of the video the dance had, in seconds, or 0 when it didn't say.
  duration: number;
  // Something the dancer has to know now.
  message: ReactNode;
  // The video to carry on with, and its length in seconds, or 0.
  onPicked: (video: File, length: number) => void;
  onBack: () => void;
};

// A saved dance whose video the phone no longer has. Picking it again brings the dance back as it was left.
export function MissingVideo({ name, duration, message, onPicked, onBack }: MissingVideoProps) {
  const picker = useRef<HTMLInputElement>(null);
  // A video of another length than the dance had, waiting for the dancer to decide.
  const [other, setOther] = useState<{ video: File; length: number } | null>(null);
  const [failed, setFailed] = useState(false);

  const check = async (video: File) => {
    setOther(null);
    setFailed(false);
    const length = await lengthOf(video);
    if (length === null) setFailed(true);
    else if (length && duration && Math.abs(length - duration) > SAME_LENGTH) setOther({ video, length });
    else onPicked(video, length);
  };

  const choose = () => picker.current?.click();

  return (
    <div className="start-screen">
      <div className="flex flex-col gap-4 short:gap-2">
        <button type="button" onClick={onBack} className="-mt-2 min-h-11 self-start text-lg font-semibold">
          Back
        </button>
        <h1 className="shout text-[min(17vw,9dvh)] beside:text-[min(18dvh,9vw)]">
          {other ? "A different" : "Choose the"} <br />
          {other ? "length" : "video again"}
        </h1>
        <p className="max-w-md text-lg wrap-anywhere text-quiet">
          {other
            ? `This video is ${inSeconds(other.length)} long. “${name}” had one of ${inSeconds(duration)}, so its loop and counts may not match.`
            : `The video for “${name}” is gone from the app. Its loop, speed, mirror and counts are still here.`}
        </p>
      </div>

      <div className="w-full max-w-md">
        <input
          ref={picker}
          type="file"
          accept="video/*"
          className="hidden"
          aria-label="Video for this dance"
          onChange={(event) => {
            const video = event.target.files?.[0];
            if (video) void check(video);
            // Lets the same file be picked again.
            event.target.value = "";
          }}
        />
        <div className="sheet flex flex-col gap-2">
          {(failed || message) && (
            <p role="alert" className="text-lg font-semibold">
              {failed ? "That video can’t be opened. Try another one." : message}
            </p>
          )}
          <button type="button" onClick={choose} className="main-button">
            {other ? "Choose another video" : "Choose the video"}
          </button>
          {other && (
            <button
              type="button"
              onClick={() => onPicked(other.video, other.length)}
              className="min-h-12 rounded-tile bg-panel px-4 font-semibold"
            >
              Use this one anyway
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
