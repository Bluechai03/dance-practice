"use client";

import { useEffect } from "react";

// Keeps the screen on while `active` is true. The browser drops the lock when the page is hidden, so
// it is asked for again when the dancer comes back.
export const useWakeLock = (active: boolean) => {
  useEffect(() => {
    if (!active || !("wakeLock" in navigator)) return;

    let held: WakeLockSentinel | null = null;
    let finished = false;

    const acquire = async () => {
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (finished) void lock.release();
        else held = lock;
      } catch {
        // Refused, for example in low power mode. The video still plays.
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void acquire();
    };

    void acquire();
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      finished = true;
      document.removeEventListener("visibilitychange", onVisibilityChange);
      void held?.release();
    };
  }, [active]);
};
