import { useEffect, useRef } from "react";

const STEPS = {
  iphone: [
    <>
      Tap <b>Share</b>. It may be under <b>•••</b>
    </>,
    <>
      Tap <b>Add to Home Screen</b>
    </>,
    <>Open Andagain from there and choose your video</>,
  ],
  android: [
    <>
      Open the browser’s menu, <b>⋮</b>
    </>,
    <>
      Tap <b>Add to Home screen</b>
    </>,
    <>Open Andagain from there and choose your video</>,
  ],
};

type HomeScreenProps = {
  phone: keyof typeof STEPS;
  onBack: () => void;
  // Skips this, and goes on with the video here.
  onSkip: () => void;
};

// Suggested once, before the first dance is added in a phone's browser.
export function HomeScreen({ phone, onBack, onSkip }: HomeScreenProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  // Tells a screen reader that a new screen has opened.
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className="start-screen">
      <div className="flex flex-col gap-4 short:gap-2">
        <button type="button" onClick={onBack} className="-mt-2 min-h-11 self-start text-lg font-semibold">
          Back
        </button>
        <h1 ref={heading} tabIndex={-1} className="shout text-[min(17vw,9dvh)] outline-none beside:text-[min(18dvh,9vw)]">
          Add it to your <br />
          Home Screen
        </h1>
        <p className="max-w-md text-quiet">
          It opens like an app, also without internet, and your phone is less likely to clear your saved dances.
        </p>
      </div>

      <div className="w-full max-w-md">
        <div className="sheet flex flex-col gap-3 short:gap-2 short:py-2">
          <ol className="flex list-decimal flex-col gap-2 pl-6 text-xl short:gap-0 short:text-lg">
            {STEPS[phone].map((step, index) => (
              <li key={index}>{step}</li>
            ))}
          </ol>
          {phone === "iphone" && (
            <p className="font-semibold">Dances saved here in the browser don’t move to the Home Screen app.</p>
          )}
          <p className="text-quiet">A phone can still lose a saved dance, so keep the original video.</p>
          <button type="button" onClick={onSkip} className="main-button short:min-h-14">
            Not now, choose a video
          </button>
        </div>
      </div>
    </div>
  );
}
