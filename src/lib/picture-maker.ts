// Twice the height the filmstrip is shown at, so the pictures stay sharp on a phone screen.
const FILMSTRIP_HEIGHT = 176;
// For the list of dances. Sharp at the size a phone shows it.
const LIST_HEIGHT = 640;
const GIVE_UP_AFTER = 4000;
// How long to wait for the new picture when the browser doesn't announce it, in milliseconds.
const PICTURE_WAIT = 150;
const LONG_PICTURE_WAIT = 600;
// How far the announced picture may be from the moment asked for, in seconds. A picture stays on for a while,
// so it's rarely exact.
const CLOSE_ENOUGH = 0.12;

export type PictureMaker = {
  /** The picture at a moment in the video, as an image address. Null when it can't be made. */
  at: (seconds: number) => Promise<string | null>;
  close: () => void;
};

// Resolves when the browser has a new picture ready to draw. A seek can finish a moment before that,
// and drawing too early gives a black or an old picture. The browser may also still announce the old picture
// first, so only one from the right moment counts. Nothing new comes when the seek lands on the picture that is
// already there, and some browsers announce nothing at all, so the wait has an end. `browser` is shared by all
// pictures: one that has announced a picture before gets the long wait, because when it's busy, it's just late.
const newPicture = (video: HTMLVideoElement, seconds: number, arrived: Promise<void>, browser: { announces: boolean }) =>
  new Promise<void>((resolve) => {
    let waiting = true;
    const done = () => {
      waiting = false;
      resolve();
    };
    const listen = () =>
      video.requestVideoFrameCallback((_, { mediaTime }) => {
        browser.announces = true;
        if (Math.abs(mediaTime - seconds) < CLOSE_ENOUGH) done();
        else if (waiting) listen();
      });
    if ("requestVideoFrameCallback" in video) listen();
    arrived.then(() =>
      setTimeout(() => (browser.announces ? setTimeout(done, LONG_PICTURE_WAIT - PICTURE_WAIT) : done()), PICTURE_WAIT),
    );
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
export function openPictureMaker(videoUrl: string, height = FILMSTRIP_HEIGHT): PictureMaker {
  const video = document.createElement("video");
  const canvas = document.createElement("canvas");
  const made = new Map<number, Promise<string | null>>();
  const browser = { announces: false };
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
    const drawable = newPicture(video, seconds, arrived, browser);
    video.currentTime = seconds;
    await arrived;
    await drawable;
    if (closed || !video.videoWidth) return null;
    canvas.height = height;
    canvas.width = Math.round((height * video.videoWidth) / video.videoHeight);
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

/** One picture that stands for a whole video. It has its own address for the video, so it can finish after the dancer has left. */
export async function pictureOf(video: Blob, duration: number): Promise<string | null> {
  const url = URL.createObjectURL(video);
  const maker = openPictureMaker(url, LIST_HEIGHT);
  // The beginning is often black, or shows nobody yet.
  const picture = await maker.at(duration / 2 || 1);
  maker.close();
  URL.revokeObjectURL(url);
  return picture;
}

/** A video's length in seconds, or 0 when it doesn't say or is slow to. Null when it can't be opened. */
export function lengthOf(file: Blob): Promise<number | null> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  return new Promise<number | null>((resolve) => {
    const done = (length: number | null) => {
      clearTimeout(timer);
      video.onloadedmetadata = video.onerror = null;
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
      resolve(length);
    };
    const timer = setTimeout(() => done(0), GIVE_UP_AFTER);
    video.onloadedmetadata = () =>
      done(!video.videoWidth ? null : Number.isFinite(video.duration) ? video.duration : 0);
    video.onerror = () => done(null);
    video.preload = "metadata";
    video.src = url;
  });
}
