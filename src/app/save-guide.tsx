"use client";

import { useEffect, useRef, useState } from "react";

const share = "M13 5l8 7-8 7v-4c-5 0-8 1-10 4 0-6 4-10 10-10z";
const paperPlane = "M21 3L3 10l7 3 3 8zM21 3L10 13";

// The words match the buttons in each app, so check them again when an app changes.
const apps = [
  {
    name: "TikTok",
    open: "On the video, tap",
    shareIcon: share,
    save: "Download",
    help: "No “Download”? The creator has turned saving off, so pick another dance.",
  },
  {
    name: "Instagram",
    open: "On the reel, tap",
    shareIcon: paperPlane,
    save: "Download",
    help: "No “Download”? The account is private or has turned it off. Some reels also save without their music.",
  },
];

type SaveGuideProps = {
  onBack: () => void;
  onPick: () => void;
};

// Shows how to get a dance out of TikTok or Instagram and onto the phone, so it can be opened here.
export function SaveGuide({ onBack, onPick }: SaveGuideProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [chosen, setChosen] = useState("TikTok");

  // Tells a screen reader that a new screen has opened.
  useEffect(() => heading.current?.focus(), []);

  return (
    <div className="start-screen">
      <div className="flex flex-col gap-4 short:gap-2">
        <button type="button" onClick={onBack} className="-mt-2 flex min-h-11 items-center gap-2 self-start text-lg font-semibold">
          <Icon path="M15 4l-8 8 8 8" />
          Back
        </button>
        <h1
          ref={heading}
          tabIndex={-1}
          className="shout text-[min(19vw,10dvh)] beside:text-[min(20dvh,10vw)] outline-none"
        >
          Save the <br />
          dance first
        </h1>
      </div>

      <div className="w-full max-w-md">
        <div className="sheet flex flex-col gap-3 short:gap-2 short:py-2">
        <div className="flex gap-1 rounded-main bg-panel p-1">
          {apps.map(({ name }) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === chosen}
              onClick={() => setChosen(name)}
              className="min-h-12 flex-1 rounded-tile text-lg font-semibold short:min-h-11 aria-pressed:bg-on aria-pressed:text-on-ink"
            >
              {name}
            </button>
          ))}
        </div>

        {/* Both guides sit in the same space and one is hidden, so switching never moves the button. */}
        <div className="grid">
          {apps.map((app) => (
            <div key={app.name} className={`[grid-area:1/1] ${app.name === chosen ? "" : "invisible"}`}>
              <ol className="flex flex-col gap-3 text-xl short:gap-0 short:text-lg">
                <Step number={1}>
                  {app.open}{" "}
                  <span className="whitespace-nowrap">
                    <b>Share</b> <Icon path={app.shareIcon} />
                  </span>
                </Step>
                <Step number={2}>
                  Tap <b>{app.save}</b>
                </Step>
                <Step number={3}>Come back and choose it</Step>
              </ol>
              <p className="mt-3 text-quiet short:mt-1">{app.help}</p>
            </div>
          ))}
        </div>

        <button type="button" onClick={onPick} className="main-button short:min-h-14">
          Choose a video
        </button>
        </div>
      </div>
    </div>
  );
}

function Step({ number, children }: { number: number; children: React.ReactNode }) {
  return (
    <li className="flex min-h-10 items-center gap-4 short:min-h-8">
      {/* The list already counts for a screen reader. */}
      <span aria-hidden="true" className="shout w-8 text-5xl short:text-3xl">
        {number}
      </span>
      <span>{children}</span>
    </li>
  );
}

function Icon({ path }: { path: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="inline size-6 fill-none stroke-current stroke-2">
      <path d={path} />
    </svg>
  );
}
