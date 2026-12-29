"use client";

import { useEffect, useRef, type RefObject } from "react";

// How often the glow is redrawn, in milliseconds. It's so blurred that a phone needn't do more.
const EVERY = 100;
// Some browsers have the new picture ready only a moment after a paused video has moved.
const KEEP_DRAWING_FOR = 600;
// How far each round of blurring reaches, in pixels of the small picture.
const BLUR_ROUNDS = [1, 2, 3];

// Lays the picture over itself, a little to each side, so that every pixel ends up as a mix of those around it.
// CSS can blur too, but it does so again for every new frame on the screen, and on a large screen the video then
// stutters.
const blur = (context: CanvasRenderingContext2D) => {
  const { canvas } = context;
  for (const reach of BLUR_ROUNDS) {
    for (const [x, y] of [[reach, 0], [-reach, 0], [0, reach], [0, -reach]]) {
      context.globalAlpha = 0.4;
      context.drawImage(canvas, x, y);
    }
  }
  context.globalAlpha = 1;
};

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
      blur(context);
    }, EVERY);
    return () => clearInterval(timer);
  }, [video]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-1 overflow-hidden">
      <canvas
        ref={canvas}
        width={18}
        height={32}
        className={`size-full brightness-75 saturate-150 ${mirrored ? "-scale-x-100" : ""}`}
      />
    </div>
  );
}
