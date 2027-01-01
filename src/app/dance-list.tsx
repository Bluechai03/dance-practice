import { useEffect, useRef, useState } from "react";
import { deleteDance, renameDance, type ListedDance } from "@/lib/dance-store";
import { MoreIcon } from "./icons";

const LONGEST_NAME = 60;

/** A dance in the list. One without a state is saved. */
export type DanceTile = ListedDance & { state?: "Saving…" | "Not saved" };

type DanceListProps = {
  dances: DanceTile[];
  onOpen: (id: string) => void;
  // A dance was renamed or deleted.
  onChanged: () => Promise<void>;
};

// The dancer's saved dances, the one used last first. A tap opens one, and the dots beside its name rename or delete it.
export function DanceList({ dances, onOpen, onChanged }: DanceListProps) {
  const [editing, setEditing] = useState<ListedDance | null>(null);

  return (
    <>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-x-1.5 gap-y-3">
        {dances.map((dance) => (
          <li key={dance.id} className="relative min-w-0">
            <button
              type="button"
              onClick={() => onOpen(dance.id)}
              className="flex w-full flex-col rounded-tile text-left -outline-offset-3"
            >
              <span className="block aspect-3/4 w-full overflow-hidden rounded-tile bg-panel">
                {/* eslint-disable-next-line @next/next/no-img-element -- It's on the phone already. */}
                {dance.picture && <img src={dance.picture} alt="" className="size-full object-cover" />}
              </span>
              <span className="flex h-11 w-full items-center pr-11 pl-1 font-semibold">
                <span className="min-w-0 leading-tight">
                  <span className="block truncate">{dance.name}</span>
                  {dance.state && <span className="block text-sm font-medium text-quiet">{dance.state}</span>}
                </span>
              </span>
            </button>
            {!dance.state && (
              <button
                type="button"
                aria-label={`Rename or delete ${dance.name}`}
                onClick={() => setEditing(dance)}
                className="absolute right-0 bottom-0 flex size-11 items-center justify-center rounded-key -outline-offset-3"
              >
                <MoreIcon />
              </button>
            )}
          </li>
        ))}
      </ul>
      {editing && <EditDance dance={editing} onChanged={onChanged} onClose={() => setEditing(null)} />}
    </>
  );
}

type EditDanceProps = { dance: ListedDance; onChanged: () => Promise<void>; onClose: () => void };

// Renames a dance, or deletes it after asking once more.
function EditDance({ dance, onChanged, onClose }: EditDanceProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(dance.name);
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => dialog.current?.showModal(), []);

  const finish = async (change: Promise<void>) => {
    try {
      await change;
      await onChanged();
      dialog.current?.close();
    } catch (error) {
      console.warn("The dance can't be changed", error);
      setFailed(true);
    }
  };
  const rename = () => {
    const wanted = name.trim();
    // A dance always has a name, so an empty one leaves it as it was.
    if (!wanted || wanted === dance.name) dialog.current?.close();
    else void finish(renameDance(dance.id, wanted));
  };

  const secondButton = "min-h-12 rounded-tile bg-panel px-4 font-semibold";

  return (
    <dialog
      ref={dialog}
      aria-labelledby="edit-dance"
      onClose={onClose}
      // A tap beside it lands on the dialog itself. One inside lands on the form.
      onClick={(event) => event.target === event.currentTarget && dialog.current?.close()}
      // Near the top, clear of a phone's keyboard.
      className="mx-auto mt-[max(1rem,12dvh)] w-[min(100%-2rem,24rem)] rounded-sheet border border-ink/25 bg-page text-ink backdrop:bg-black/70"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (asking) void finish(deleteDance(dance.id));
          else rename();
        }}
        className="flex flex-col gap-3 p-4"
      >
        <h2 id="edit-dance" className="text-xl font-bold wrap-anywhere">
          {asking ? `Delete “${dance.name}”?` : "Name this dance"}
        </h2>
        {asking ? (
          <p className="text-quiet">Its video and settings go from this app. The video you picked it from stays on your phone.</p>
        ) : (
          <input
            autoFocus
            aria-labelledby="edit-dance"
            value={name}
            maxLength={LONGEST_NAME}
            autoComplete="off"
            enterKeyHint="done"
            onChange={(event) => setName(event.target.value)}
            onFocus={(event) => event.target.select()}
            className="min-h-12 rounded-tile bg-panel px-4 text-lg"
          />
        )}
        {failed && (
          <p role="alert" className="font-semibold">
            That didn’t work. Try again.
          </p>
        )}
        <button type="submit" className="main-button">
          {asking ? "Delete" : "Save name"}
        </button>
        {asking ? (
          <button type="button" autoFocus onClick={() => dialog.current?.close()} className={secondButton}>
            Keep it
          </button>
        ) : (
          <button type="button" onClick={() => setAsking(true)} className={secondButton}>
            Delete dance
          </button>
        )}
      </form>
    </dialog>
  );
}
