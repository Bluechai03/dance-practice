// Twice the height the filmstrip is shown at, so the pictures stay sharp on a phone screen.
const PICTURE_HEIGHT = 176;
const GIVE_UP_AFTER = 4000;

export type PictureMaker = {
  /** The picture at a moment in the video, as an image address. Null when it can't be made. */
  at: (seconds: number) => Promise<string | null>;
  close: () => void;
};

const once = (element: HTMLElement, event: string) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      element.removeEventListener(event, done);
      resolve();
    };
    const timer = setTimeout(done, GIVE_UP_AFTER);
    element.addEventListener(event, done);
  });

// Takes still pictures from a video on the phone, one at a time. It uses its own copy of the video
// element, so the one being watched is never disturbed.
export function openPictureMaker(videoUrl: string): PictureMaker {
  const video = document.createElement("video");
  const canvas = document.createElement("canvas");
  const made = new Map<number, Promise<string | null>>();
  let closed = false;

  const open = async () => {
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    const ready = once(video, "loadeddata");
    video.src = videoUrl;
    await ready;
    // iPhones draw nothing from a video that has never played.
    await video.play().catch(() => {});
    video.pause();
  };

  const make = async (seconds: number) => {
    if (closed) return null;
    const arrived = once(video, "seeked");
    video.currentTime = seconds;
    await arrived;
    if (closed || !video.videoWidth) return null;
    canvas.height = PICTURE_HEIGHT;
    canvas.width = Math.round((PICTURE_HEIGHT * video.videoWidth) / video.videoHeight);
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.7);
  };

  let queue: Promise<unknown> = open();

  return {
    at: (seconds) => {
      const already = made.get(seconds);
      if (already) return already;
      const picture = queue.then(() => make(seconds)).catch(() => null);
      queue = picture;
      made.set(seconds, picture);
      return picture;
    },
    close: () => {
      closed = true;
      video.removeAttribute("src");
      video.load();
    },
  };
}
