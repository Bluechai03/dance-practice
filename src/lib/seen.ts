// Screens a dancer only needs once: the guide, and the suggestion to add the app to the Home Screen.
export type Once = "guide-seen" | "home-screen-seen";

/** Whether it was shown or skipped in this browser before. Yes too when it can't be known, or it would show on every visit. */
export const wasSeen = (what: Once) => {
  try {
    return localStorage.getItem(what) !== null;
  } catch {
    return true;
  }
};

export const markSeen = (what: Once) => {
  try {
    localStorage.setItem(what, "yes");
  } catch {
    // It then shows once more at most, or never.
  }
};
