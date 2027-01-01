/** Downloads the sample dance. Null if it can't be had. */
export const fetchSampleDance = async (signal: AbortSignal): Promise<Blob | null> => {
  try {
    const response = await fetch("/sample-dance.mp4", { signal });
    // From here on it's like a dancer's own file, and moving around in it needs no connection.
    return response.ok ? await response.blob() : null;
  } catch {
    return null;
  }
};
