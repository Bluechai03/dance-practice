const KEY = "guide-seen";

/** Whether the guide was started or skipped in this browser before. Yes too when it can't be known, or it would show on every visit. */
export const wasGuideSeen = () => {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return true;
  }
};

export const markGuideSeen = () => {
  try {
    localStorage.setItem(KEY, "yes");
  } catch {
    // It then shows once more at most, or never.
  }
};
