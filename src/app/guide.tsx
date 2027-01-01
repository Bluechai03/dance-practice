import { useEffect, useRef, type ReactNode } from "react";

// Each step shows one control on the real practice screen. Player gives these parts their light.
const STEPS = [
  {
    part: "play",
    title: "Play the dance",
    text: "Tap Play, or tap the video itself. Tap again to pause.",
  },
  {
    part: "speed",
    title: "Slow it down",
    text: "Tap 0.5× for a fast part. The music slows down too, and stays in tune.",
  },
  {
    part: "mirror",
    title: "Mirror it",
    text: "Tap Mirror to flip the video. You can then copy it like a mirror in a studio.",
  },
  {
    part: "filmstrip",
    title: "Find a move",
    text: "Tap the pictures to jump to a moment. Pinch, or tap the plus, to look closer.",
  },
  {
    part: "loop",
    title: "Repeat a move",
    text: "Tap Loop, then drag the yellow box over the move you want to learn.",
  },
  {
    part: "count",
    title: "Dance on the count",
    text: "Tap 8-count, then tap “This is 1” when you hear a 1. The video counts for you.",
  },
] as const;

export type GuidePart = (typeof STEPS)[number]["part"];
export const GUIDE_LENGTH = STEPS.length;
export const guidePart = (step: number): GuidePart => STEPS[step].part;

type GuideCardProps = {
  step: number;
  onStep: (step: number) => void;
  onSkip: () => void;
  // The sample dance stays open, with everything the dancer set on it.
  onFinish: () => void;
};

// What to try now. It lies on the sample video, so every control stays in reach.
export function GuideCard({ step, onStep, onSkip, onFinish }: GuideCardProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { title } = STEPS[step];
  const last = step === STEPS.length - 1;

  // Reads each new step out, and puts a keyboard user next to its buttons.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [step]);

  return (
    <section aria-label="Guide" className="guide-card">
      <div className="flex min-h-7 items-center justify-between">
        <p className="text-sm font-semibold text-quiet tabular-nums">
          Step {step + 1} of {STEPS.length}
        </p>
        {!last && (
          <CardButton onClick={onSkip} className="-my-2 -mr-2 px-2 text-sm underline decoration-2 underline-offset-4">
            Skip
          </CardButton>
        )}
      </div>
      <h2 ref={heading} tabIndex={-1} className="text-xl leading-tight font-extrabold outline-none">
        {title}
      </h2>
      {/* Every text sits in the same space, so the buttons stay under the finger from step to step. */}
      <div className="grid text-[0.9375rem] leading-snug">
        {STEPS.map((each, index) => (
          <p key={each.part} className={`[grid-area:1/1] ${index === step ? "" : "invisible"}`}>
            {each.text}
          </p>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5">
        {step > 0 && (
          <CardButton onClick={() => onStep(step - 1)} className="flex-1 rounded-tile bg-panel">
            Back
          </CardButton>
        )}
        <CardButton
          onClick={() => (last ? onFinish() : onStep(step + 1))}
          className="flex-2 rounded-tile bg-on text-on-ink"
        >
          {last ? "Finish" : "Next"}
        </CardButton>
      </div>
    </section>
  );
}

function CardButton({ className, onClick, children }: { className: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`min-h-11 font-semibold ${className}`}>
      {children}
    </button>
  );
}
