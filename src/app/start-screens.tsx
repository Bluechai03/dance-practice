import Image from "next/image";
import type { ReactNode } from "react";
import { Count } from "./count";
import { DanceList, type DanceTile } from "./dance-list";
import { GUIDE_LENGTH } from "./guide";
import { GuideIcon } from "./icons";
import logo from "./logo.svg";

type StartProps = {
  // Something the dancer has to know now.
  message: ReactNode;
  // The sample dance is on its way, for the guide or to try the app.
  opening: "guide" | "sample" | null;
  onPick: () => void;
  onSaveGuide: () => void;
  onGuide: () => void;
};

const quietButton = "min-h-12 self-start text-left font-semibold underline decoration-2 underline-offset-4";

// The screen for someone without a dance: the name of the game, one line on what to do, and the buttons to do it.
function NewDancerScreen({ line, message, children }: { line: ReactNode; message?: ReactNode; children: ReactNode }) {
  return (
    <div className="start-screen">
      <div className="beside:w-min">
        <Image src={logo} alt="Andagain" priority className="mb-4 h-auto w-50 short:mb-3" />
        <h1 className="shout text-[min(38vw,18dvh-1rem)] beside:text-[min(32dvh-2rem,16.5vw)]">
          Run it <br />
          back
        </h1>
        <p className="pt-5 text-lg text-quiet short:pt-3">{line}</p>
      </div>
      <div className="flex min-h-0 w-full flex-1 flex-col sm:max-w-md beside:mt-0! beside:max-w-none">
        {message && (
          <p role="alert" className="pb-3 text-lg font-semibold">
            {message}
          </p>
        )}
        <Count className="-mb-12 min-h-0 flex-1 max-sm:-mx-2 short:-mb-8" />
        <div className="sheet relative flex shrink-0 flex-col pt-16! short:pt-11!">{children}</div>
      </div>
    </div>
  );
}

type WelcomeScreenProps = { opening: boolean; onStart: () => void; onSkip: () => void };

// The very first thing a new dancer sees: the way into the guide. It waits for a tap, because the guide needs the
// sample dance, which isn't downloaded for someone who skips it.
export function WelcomeScreen({ opening, onStart, onSkip }: WelcomeScreenProps) {
  return (
    <NewDancerScreen
      line={
        <>
          New here? Try the app on a sample dance. <span className="inline-block">It’s {GUIDE_LENGTH} short steps.</span>
        </>
      }
    >
      <button type="button" onClick={onStart} aria-disabled={opening} className="main-button mb-2">
        <Waiting when={opening} label="Show me how" />
      </button>
      <button type="button" onClick={onSkip} className={quietButton}>
        Skip the guide
      </button>
    </NewDancerScreen>
  );
}

type FirstScreenProps = StartProps & { onSample: () => void };

// What a new dancer sees after the guide: the ways to get a video, or to try the app without one.
export function FirstScreen({ message, opening, onSample, onGuide, ...actions }: FirstScreenProps) {
  return (
    <NewDancerScreen
      message={message}
      line={
        <>
          Use a video you’ve saved. <span className="inline-block">It’s never uploaded.</span>
        </>
      }
    >
      <PickButtons {...actions}>
        <div className="flex justify-between">
          <button
            type="button"
            onClick={onSample}
            aria-disabled={opening !== null}
            className={`${quietButton} aria-disabled:no-underline`}
          >
            <Waiting when={opening === "sample"} label="Try a sample dance" waiting="Opening the sample dance…" />
          </button>
          <GuideButton opening={opening} onGuide={onGuide} />
        </div>
      </PickButtons>
    </NewDancerScreen>
  );
}

type DancesScreenProps = StartProps & {
  dances: DanceTile[];
  onOpen: (id: string) => void;
  onChanged: () => Promise<void>;
};

// What a returning dancer sees: the saved dances, which scroll away under the buttons.
export function DancesScreen({ dances, onOpen, onChanged, message, opening, onGuide, ...actions }: DancesScreenProps) {
  return (
    <div className="start-screen">
      <div className="-mb-12 flex min-h-0 flex-1 flex-col beside:mb-0 beside:flex-2">
        <h1 className="shout text-[min(16vw,9dvh)] beside:text-[min(16dvh,7vw)]">Your dances</h1>
        <div className="flex items-center justify-between gap-4 pt-3 pb-4 short:pt-2 short:pb-2">
          <p className="text-balance text-quiet">
            Your videos stay on this phone, never uploaded. <span className="inline-block">Keep the originals too.</span>
          </p>
          <GuideButton opening={opening} onGuide={onGuide} />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto rounded-t-tile pb-10 beside:pb-0">
          <DanceList dances={dances} onOpen={onOpen} onChanged={onChanged} />
        </div>
      </div>
      <div className="flex w-full shrink-0 flex-col sm:max-w-md beside:max-w-none">
        {message && (
          <p role="alert" className="relative z-1 -mx-4 bg-page px-4 py-3 text-lg font-semibold">
            {message}
          </p>
        )}
        <div className="sheet relative flex shrink-0 flex-col">
          <PickButtons {...actions} />
        </div>
      </div>
    </div>
  );
}

type PickButtonsProps = Pick<StartProps, "onPick" | "onSaveGuide"> & { children?: ReactNode };

function PickButtons({ children, onPick, onSaveGuide }: PickButtonsProps) {
  return (
    <>
      <button type="button" onClick={onPick} className="mb-2 main-button">
        Choose a video
      </button>
      {children}
      <button type="button" onClick={onSaveGuide} className={quietButton}>
        Save one from TikTok or Instagram
      </button>
    </>
  );
}

// Goes through the guide again.
function GuideButton({ opening, onGuide }: Pick<StartProps, "opening" | "onGuide">) {
  return (
    <button
      type="button"
      onClick={onGuide}
      aria-disabled={opening !== null}
      title="Learn how the app works"
      className={`flex min-h-12 shrink-0 items-center gap-2 font-semibold ${opening === "guide" ? "motion-safe:animate-pulse" : ""}`}
    >
      <GuideIcon />
      Guide
    </button>
  );
}

function Waiting({ when, label, waiting = "Opening the sample…" }: { when: boolean; label: string; waiting?: string }) {
  return (
    <span aria-live="polite" className={when ? "motion-safe:animate-pulse" : ""}>
      {when ? waiting : label}
    </span>
  );
}
