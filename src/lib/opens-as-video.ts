// A browser that gives no answer in this time doesn't keep the dancer waiting. In milliseconds.
const GIVE_UP_AFTER = 5000;

/** Whether the browser can show this file as a video. It's tried out of sight, so the open video isn't disturbed. */
export const opensAsVideo = (videoUrl: string) =>
  new Promise<boolean>((resolve) => {
    const video = document.createElement("video");
    const answer = (opens: boolean) => {
      clearTimeout(timer);
      video.onloadedmetadata = video.onerror = null;
      video.removeAttribute("src");
      video.load();
      resolve(opens);
    };
    const timer = setTimeout(() => answer(true), GIVE_UP_AFTER);
    // Some browsers open only the sound of a video they can't show.
    video.onloadedmetadata = () => answer(video.videoWidth > 0);
    video.onerror = () => answer(false);
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = videoUrl;
  });
