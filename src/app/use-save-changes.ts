import { useEffect, useEffectEvent, useRef } from "react";

// A drag changes the loop on every frame. Saving waits until it has been still this long, in milliseconds.
const SETTLES = 300;

// Saves a value a moment after it changes, and at once when the dancer leaves. The value it starts with is saved already.
export function useSaveChanges<T>(value: T, save: (value: T) => void) {
  const saved = useRef(value);
  const saveNow = useEffectEvent(() => {
    if (saved.current === value) return;
    saved.current = value;
    save(value);
  });

  useEffect(() => {
    const timer = setTimeout(() => saveNow(), SETTLES);
    return () => clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    // A phone can close an app in the background without another word.
    const onLeave = () => document.visibilityState === "hidden" && saveNow();
    document.addEventListener("visibilitychange", onLeave);
    return () => {
      document.removeEventListener("visibilitychange", onLeave);
      saveNow();
    };
  }, []);
}
