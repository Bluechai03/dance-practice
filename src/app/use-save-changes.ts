import { useEffect, useEffectEvent, useRef } from "react";
import type { Settings } from "@/lib/dance-store";

// A drag changes the loop on every frame. Saving waits until it has been still this long, in milliseconds.
const SETTLES = 300;

// The settings the player starts with are saved already.
export function useSaveChanges(value: Settings, save: (value: Settings) => Promise<void>) {
  const saved = useRef<Settings | null>(value);
  const saveNow = useEffectEvent(() => {
    if (saved.current === value) return;
    saved.current = value;
    save(value).catch((error) => {
      console.warn("The settings can't be saved", error);
      // Tried again with the next change, or when the dancer leaves.
      if (saved.current === value) saved.current = null;
    });
  });

  useEffect(() => {
    // A count edit is a single tap. Start saving before the dancer closes the app after Done.
    if (value.count !== saved.current?.count) {
      saveNow();
      return;
    }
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
