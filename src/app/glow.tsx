"use client";

import { useEffect, useRef, type RefObject } from "react";

// How often the glow is redrawn, in milliseconds. It's so blurred that a phone needn't do more.
const EVERY = 100;
// Some browsers have the new picture ready only a moment after a paused video has moved.
const KEEP_DRAWING_FOR = 600;

type GlowProps = {
  video: RefObject<HTMLVideoElement | null>;
  mirrored: boolean;
};

// The dance itself, very blurred, behind the whole screen. It's what the glass controls let through.
export function Glow({ video, mirrored }: GlowProps) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let time = -1;
    let movedAt = 0;
    const timer = setInterval(() => {
      const element = video.current;
      const context = canvas.current?.getContext("2d");
      if (!element || !context || element.readyState < 2) return;
      if (element.currentTime !== time) {
        time = element.currentTime;
        movedAt = performance.now();
      }
      // A video that stands still needs no new glow.
      if (performance.now() - movedAt > KEEP_DRAWING_FOR) return;
      context.drawImage(element, 0, 0, context.canvas.width, context.canvas.height);
    }, EVERY);
    return () => clearInterval(timer);
  }, [video]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-1 overflow-hidden">
      {/* Blurred small and then enlarged, which is far less work than blurring the whole screen. */}
      <canvas
        ref={canvas}
        width={18}
        height={32}
        className={`absolute top-1/2 left-1/2 h-1/8 w-1/8 -translate-1/2 scale-y-1000 blur-[5px] brightness-75 saturate-150 ${mirrored ? "-scale-x-1000" : "scale-x-1000"}`}
      />
    </div>
  );
}
