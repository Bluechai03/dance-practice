// Twice the height the filmstrip is shown at, so the pictures stay sharp on a phone screen.
const PICTURE_HEIGHT = 176;
const GIVE_UP_AFTER = 4000;
const PICTURE_WAIT = 150;

export type PictureMaker = {
  /** The picture at a moment in the video, as an image address. Null when it can't be made. */
  at: (seconds: number) => Promise<string | null>;
  close: () => void;
};

// Resolves when the browser has a new picture ready to draw. A seek can finish a moment before that,
// and drawing too early gives a black or an old picture. Nothing new comes when the seek lands on the
// picture that is already there, so the wait is short.
const newPicture = (video: HTMLVideoElement, arrived: Promise<void>) =>
  new Promise<void>((resolve) => {
    if ("requestVideoFrameCallback" in video) video.requestVideoFrameCallback(() => resolve());
    arrived.then(() => setTimeout(resolve, PICTURE_WAIT));
  });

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
    const drawable = newPicture(video, arrived);
    video.currentTime = seconds;
    await arrived;
    await drawable;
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
