// What the app asks of the phone so that it's still there later: a copy that opens without a connection, storage that
// isn't cleared, and a place on the Home Screen.

/** Keeps a copy of the app on the phone. Only a build has the file that does it (scripts/offline). */
export const keepForOffline = () => {
  if (process.env.NODE_ENV !== "production") return;
  // Missing on an address without https, and refused by some private windows.
  navigator.serviceWorker?.register("/sw.js").catch((error) => console.warn("The app won't open offline", error));
};

/** Asks the browser not to clear the saved dances by itself. It may say no, and it can still lose them. */
export const askToKeepStorage = () => {
  navigator.storage?.persist?.().catch((error) => console.warn("The storage isn't lasting", error));
};

/** Which phone's browser the app is open in. Null on a computer, and in the app on the Home Screen. */
export const phoneBrowser = (): "iphone" | "android" | null => {
  const installed =
    matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (installed) return null;
  const { userAgent, maxTouchPoints } = navigator;
  // An iPad says it's a Mac.
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return "iphone";
  return /Android/.test(userAgent) ? "android" : null;
};
