import { useEffect, useState } from "react";
import { findBeat, listen } from "@/lib/beats";
import type { Count } from "@/lib/eight-counts";
import { readSound } from "@/lib/sound";

/** What was heard in a video. `beat` is null when there was nothing to hear. */
export type Music = {
  beat: Count | null;
  /** The beat closest to a tempo, in beats a minute. */
  beatNear: (tempo: number) => Count | null;
};

/** Listens to a video once, as soon as that's wanted. Null until it's done. */
export function useMusic(videoUrl: string, wanted: boolean): Music | null {
  const [music, setMusic] = useState<Music | null>(null);

  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    readSound(videoUrl).then((sound) => {
      // Another video was opened meanwhile.
      if (gone) return;
      const rises = sound && listen(sound);
      setMusic({ beat: rises && findBeat(rises), beatNear: (tempo) => rises && findBeat(rises, tempo) });
    });
    return () => {
      gone = true;
    };
  }, [videoUrl, wanted]);

  return music;
}
