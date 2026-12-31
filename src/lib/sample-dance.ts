import { opensAsVideo } from "./opens-as-video";

/** Downloads the sample dance and returns an address to play it from, or null if it can't be shown. */
export const openSampleDance = async (signal: AbortSignal): Promise<string | null> => {
  let videoUrl: string;
  try {
    const response = await fetch("/sample-dance.mp4", { signal });
    if (!response.ok) return null;
    // In the browser's memory it behaves like a dancer's own file, and moving around in it needs no connection.
    videoUrl = URL.createObjectURL(await response.blob());
  } catch {
    return null;
  }
  if (await opensAsVideo(videoUrl)) return videoUrl;
  URL.revokeObjectURL(videoUrl);
  return null;
};
