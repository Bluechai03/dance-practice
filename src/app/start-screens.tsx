import type { ReactNode } from "react";
import { Count } from "./count";
import { DanceList, type DanceTile } from "./dance-list";

type StartProps = {
  // Something the dancer has to know now.
  message: ReactNode;
  onPick: () => void;
  onGuide: () => void;
};

type FirstScreenProps = StartProps & {
  // The sample dance is on its way.
  sampleOpening: boolean;
  onSample: () => void;
};

const quietButton = "min-h-12 self-start text-left font-semibold underline decoration-2 underline-offset-4";

// What a new dancer sees: one line on what to do, and the buttons to do it, or to try the app without a video.
export function FirstScreen({ message, sampleOpening, onSample, ...actions }: FirstScreenProps) {
  return (
    <div className="start-screen">
      <div className="beside:w-min">
        <h1 className="shout text-[min(38vw,18dvh)] beside:text-[min(32dvh,16.5vw)]">
          Run it <br />
          back
        </h1>
        <p className="pt-5 text-lg text-quiet short:pt-3">
          Use a video you’ve saved. <span className="inline-block">It’s never uploaded.</span>
        </p>
      </div>
      <div className="flex min-h-0 w-full flex-1 flex-col sm:max-w-md beside:mt-0! beside:max-w-none">
        {message && (
          <p role="alert" className="pb-3 text-lg font-semibold">
            {message}
          </p>
        )}
        <Count className="-mb-12 min-h-0 flex-1 max-sm:-mx-2 short:-mb-8" />
        <PickButtons className="pt-16! short:pt-11!" {...actions}>
          <button
            type="button"
            onClick={onSample}
            aria-disabled={sampleOpening}
            className={`${quietButton} aria-disabled:no-underline`}
          >
            <span aria-live="polite" className={sampleOpening ? "motion-safe:animate-pulse" : ""}>
              {sampleOpening ? "Opening the sample dance…" : "Try a sample dance"}
            </span>
          </button>
        </PickButtons>
      </div>
    </div>
  );
}

type DancesScreenProps = StartProps & {
  dances: DanceTile[];
  onOpen: (id: string) => void;
  onChanged: () => Promise<void>;
};

// What a returning dancer sees: the saved dances, which scroll away under the buttons.
export function DancesScreen({ dances, onOpen, onChanged, message, ...actions }: DancesScreenProps) {
  return (
    <div className="start-screen">
      <div className="-mb-12 flex min-h-0 flex-1 flex-col beside:mb-0 beside:flex-2">
        <h1 className="shout text-[min(16vw,9dvh)] beside:text-[min(16dvh,7vw)]">Your dances</h1>
        <p className="pt-3 pb-4 text-quiet short:pt-2 short:pb-2">
          Your videos stay on this phone. <span className="inline-block">They’re never uploaded.</span>
        </p>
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
        <PickButtons {...actions} />
      </div>
    </div>
  );
}

type PickButtonsProps = Omit<StartProps, "message"> & { className?: string; children?: ReactNode };

function PickButtons({ className = "", children, onPick, onGuide }: PickButtonsProps) {
  return (
    <div className={`sheet relative flex shrink-0 flex-col ${className}`}>
      <button type="button" onClick={onPick} className="mb-2 main-button">
        Choose a video
      </button>
      {children}
      <button type="button" onClick={onGuide} className={quietButton}>
        Save one from TikTok or Instagram
      </button>
    </div>
  );
}
