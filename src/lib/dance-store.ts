import type { Count } from "./eight-counts";
import type { Loop } from "./loop";

// The only code that touches storage. Everything stays in the browser on this phone, in three places: what the dancer
// set, the pictures for the list, and the videos. They are apart so that changing a setting never writes a whole video
// again, and so that the settings outlive a video the phone has cleared.

/** How the dancer left a dance. The loop is kept while it's off, so that turning it on brings it back. */
export type Settings = {
  mirrored: boolean;
  speed: number;
  loop: Loop | null;
  looping: boolean;
  /** Absent on new dances and those saved before counts were kept. */
  count?: Count | null;
};

export const NEW_DANCE_SETTINGS: Settings = { mirrored: false, speed: 1, loop: null, looping: false };

/** One saved dance. `duration` is the video's length in seconds, or 0 when it doesn't say. `usedAt` is in milliseconds. */
type Dance = { id: string; name: string; duration: number; usedAt: number; settings: Settings };

/** What is in the video, or the file itself when it was too large to read. */
type StoredVideo = Blob | { bytes: ArrayBuffer; type: string };

/** A dance as the list shows it. The picture is an image address, or null until there is one. */
export type ListedDance = Pick<Dance, "id" | "name"> & { picture: string | null };

const DANCES = "dances";
const PICTURES = "pictures";
const VIDEOS = "videos";

const answer = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const connect = () => {
  const request = indexedDB.open("dance-practice", 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore(DANCES, { keyPath: "id" });
    request.result.createObjectStore(PICTURES);
    request.result.createObjectStore(VIDEOS);
  };
  return answer(request);
};

// How long the phone gets to answer, in milliseconds. An iPhone can leave a request without any answer at all, and the
// dancer has to be told then too. Copying a large video takes a while.
const PATIENCE = { reading: 5_000, changing: 10_000, video: 60_000 };

const inTime = <T>(work: Promise<T>, patience: number) => {
  let timer: ReturnType<typeof setTimeout>;
  const tooLong = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new DOMException("No answer", "TimeoutError")), patience);
  });
  return Promise.race([work, tooLong]).finally(() => clearTimeout(timer));
};

// Does some reading and writing that succeeds or fails as a whole. The browser takes these in the order they were asked
// for. Each one connects again, because an iPhone can drop a connection while the app is in the background.
async function inStorage<T>(
  places: string[],
  mode: IDBTransactionMode,
  patience: number,
  work: (place: (name: string) => IDBObjectStore) => Promise<T>,
): Promise<T> {
  const connection = await inTime(connect(), patience);
  try {
    const transaction = connection.transaction(places, mode);
    const finished = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    try {
      const [result] = await inTime(Promise.all([work((name) => transaction.objectStore(name)), finished]), patience);
      return result;
    } catch (error) {
      // When everything is called off, this has the reason. The requests only say that they were called off.
      const reason = transaction.error ?? error;
      try {
        // Some failures leave the rest standing, which would keep a dance without its video.
        transaction.abort();
      } catch {
        // It was called off already.
      }
      throw reason;
    }
  } finally {
    connection.close();
  }
}

const change = (id: string, changes: Partial<Dance>) =>
  inStorage([DANCES], "readwrite", PATIENCE.changing, async (place) => {
    const dance: Dance | undefined = await answer(place(DANCES).get(id));
    // Nothing to change when it was deleted, or never fitted.
    if (dance) await answer(place(DANCES).put({ ...dance, ...changes }));
  });

// "Dance 4" when the highest one so far is "Dance 3". The file's own name is no help: a phone calls videos things like
// IMG_4599, and a file name is never to end up in a backup.
const nextName = (dances: Dance[]) => {
  const numbers = dances.map(({ name }) => Number(/^Dance (\d+)$/.exec(name)?.[1] ?? 0));
  return `Dance ${Math.max(0, ...numbers) + 1}`;
};

/** Every saved dance, with the one used last first. */
export const listDances = () =>
  inStorage([DANCES, PICTURES], "readonly", PATIENCE.reading, async (place) => {
    const dances: Dance[] = await answer(place(DANCES).getAll());
    dances.sort((one, other) => other.usedAt - one.usedAt);
    return Promise.all(
      dances.map(async ({ id, name }): Promise<ListedDance> => {
        const picture: string | undefined = await answer(place(PICTURES).get(id));
        return { id, name, picture: picture ?? null };
      }),
    );
  });

// Up to this size, in bytes, what is in the video is stored, and not the file itself. An iPhone can refuse to store a
// picked file (bugs.webkit.org 188438), though the page can read it. A larger video could take more memory than a phone has.
const LARGE = 300_000_000;

const toStore = async (video: Blob): Promise<StoredVideo> => {
  if (video.size > LARGE) return video;
  try {
    return { bytes: await inTime(video.arrayBuffer(), PATIENCE.video), type: video.type };
  } catch (error) {
    console.warn("The video can't be read, so its file is stored", error);
    return video;
  }
};

/** Whether a dance was saved. The reason is the browser's own name for what went wrong. */
export type Saved = { result: "saved" | "no-room" } | { result: "failed"; reason: string };

const notSaved = (error: unknown): Saved => {
  console.warn("The dance can't be saved", error);
  if (error instanceof DOMException && error.name === "QuotaExceededError") return { result: "no-room" };
  return { result: "failed", reason: error instanceof Error ? error.name : "unknown" };
};

/** Saves a new dance with a copy of its video, and names it. Saves nothing at all when that can't be done. */
export async function addDance(id: string, video: Blob, duration: number): Promise<Saved> {
  try {
    const stored = await toStore(video);
    await inStorage([DANCES, VIDEOS], "readwrite", PATIENCE.video, async (place) => {
      const others = (await answer<Dance[]>(place(DANCES).getAll())).filter((dance) => dance.id !== id);
      const dance: Dance = { id, name: nextName(others), duration, usedAt: Date.now(), settings: NEW_DANCE_SETTINGS };
      await Promise.all([answer(place(DANCES).put(dance)), answer(place(VIDEOS).put(stored, id))]);
    });
    return { result: "saved" };
  } catch (error) {
    return notSaved(error);
  }
}

/** Saves the video again for a dance that lost it. Its name, picture and settings stay. */
export async function restoreVideo(id: string, video: Blob, duration: number): Promise<Saved> {
  try {
    const stored = await toStore(video);
    await inStorage([DANCES, VIDEOS], "readwrite", PATIENCE.video, async (place) => {
      const dance: Dance | undefined = await answer(place(DANCES).get(id));
      // It was deleted in the meantime.
      if (!dance) return;
      await Promise.all([
        answer(place(DANCES).put({ ...dance, duration, usedAt: Date.now() })),
        answer(place(VIDEOS).put(stored, id)),
      ]);
    });
    return { result: "saved" };
  } catch (error) {
    return notSaved(error);
  }
}

/** Drops every saved video and keeps the rest, as a phone might. Only for trying out getting a dance back. */
export const forgetVideos = () =>
  inStorage([VIDEOS], "readwrite", PATIENCE.changing, async (place) => void (await answer(place(VIDEOS).clear())));

/** A dance as it was left. The video is null when the phone no longer has it, and it's all null when the dance is gone. */
export const openDance = (id: string) =>
  inStorage([DANCES, VIDEOS], "readonly", PATIENCE.changing, async (place) => {
    const dance: Dance | undefined = await answer(place(DANCES).get(id));
    const stored: StoredVideo | undefined = await answer(place(VIDEOS).get(id));
    if (!dance) return null;
    const video = !stored ? null : stored instanceof Blob ? stored : new Blob([stored.bytes], { type: stored.type });
    return { video, duration: dance.duration, settings: dance.settings };
  });

/** Puts a dance first in the list. Apart from opening it, so that a full phone can't keep a dance closed. */
export const markUsed = (id: string) => change(id, { usedAt: Date.now() });

export const saveSettings = (id: string, settings: Settings) => change(id, { settings });

export const renameDance = (id: string, name: string) => change(id, { name });

export const savePicture = (id: string, picture: string) =>
  inStorage([DANCES, PICTURES], "readwrite", PATIENCE.changing, async (place) => {
    // The dance can be deleted while its picture is being made.
    if (await answer(place(DANCES).getKey(id))) await answer(place(PICTURES).put(picture, id));
  });

/** Deletes a dance and everything kept for it, which frees the space its video used. */
export const deleteDance = (id: string) =>
  inStorage([DANCES, PICTURES, VIDEOS], "readwrite", PATIENCE.changing, async (place) => {
    await Promise.all([DANCES, PICTURES, VIDEOS].map((name) => answer(place(name).delete(id))));
  });
