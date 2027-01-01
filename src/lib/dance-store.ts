import type { Loop } from "./loop";

// The only code that touches storage. Everything stays in the browser on this phone, in three places: what the dancer
// set, the pictures for the list, and the videos. They are apart so that changing a setting never writes a whole video
// again, and so that the settings outlive a video the phone has cleared.

/** How the dancer left a dance. The loop is kept while it's off, so that turning it on brings it back. */
export type Settings = { mirrored: boolean; speed: number; loop: Loop | null; looping: boolean };

export const NEW_DANCE_SETTINGS: Settings = { mirrored: false, speed: 1, loop: null, looping: false };

/** One saved dance. `duration` is the video's length in seconds, or 0 when it doesn't say. `usedAt` is in milliseconds. */
type Dance = { id: string; name: string; duration: number; usedAt: number; settings: Settings };

/** The file itself, or what is in it when the phone refused the file. */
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

// Does some reading and writing that succeeds or fails as a whole. The browser takes these in the order they were asked
// for. Each one connects again, because an iPhone can drop a connection while the app is in the background.
async function inStorage<T>(
  places: string[],
  mode: IDBTransactionMode,
  work: (place: (name: string) => IDBObjectStore) => Promise<T>,
): Promise<T> {
  const connection = await connect();
  try {
    const transaction = connection.transaction(places, mode);
    const finished = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    try {
      const [result] = await Promise.all([work((name) => transaction.objectStore(name)), finished]);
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
      await finished.catch(() => {});
      throw reason;
    }
  } finally {
    connection.close();
  }
}

const change = (id: string, changes: Partial<Dance>) =>
  inStorage([DANCES], "readwrite", async (place) => {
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
  inStorage([DANCES, PICTURES], "readonly", async (place) => {
    const dances: Dance[] = await answer(place(DANCES).getAll());
    dances.sort((one, other) => other.usedAt - one.usedAt);
    return Promise.all(
      dances.map(async ({ id, name }): Promise<ListedDance> => {
        const picture: string | undefined = await answer(place(PICTURES).get(id));
        return { id, name, picture: picture ?? null };
      }),
    );
  });

const add = (id: string, video: StoredVideo, duration: number) =>
  inStorage([DANCES, VIDEOS], "readwrite", async (place) => {
    const name = nextName(await answer(place(DANCES).getAll()));
    const dance: Dance = { id, name, duration, usedAt: Date.now(), settings: NEW_DANCE_SETTINGS };
    await Promise.all([answer(place(DANCES).add(dance)), answer(place(VIDEOS).add(video, id))]);
  });

const isFull = (error: unknown) => error instanceof DOMException && error.name === "QuotaExceededError";

/** Whether a dance was saved. The reason is the browser's own name for what went wrong. */
export type Saved = { result: "saved" | "no-room" } | { result: "failed"; reason: string };

/** Saves a new dance with a copy of its video, and names it. Saves nothing at all when that can't be done. */
export async function addDance(id: string, video: Blob, duration: number): Promise<Saved> {
  try {
    try {
      await add(id, video, duration);
    } catch (error) {
      if (isFull(error)) throw error;
      // An iPhone can refuse to store a picked file, as reported for private tabs and others, though the page can read it.
      // Then what is in the file is stored instead. That takes more memory, so it isn't the first choice.
      console.warn("The video's file can't be stored, so its contents are", error);
      await add(id, { bytes: await video.arrayBuffer(), type: video.type }, duration);
    }
    return { result: "saved" };
  } catch (error) {
    console.warn("The dance can't be saved", error);
    return isFull(error) ? { result: "no-room" } : { result: "failed", reason: error instanceof Error ? error.name : "unknown" };
  }
}

/** A dance as it was left. Null when its video is gone. */
export const openDance = (id: string) =>
  inStorage([DANCES, VIDEOS], "readonly", async (place) => {
    const dance: Dance | undefined = await answer(place(DANCES).get(id));
    const stored: StoredVideo | undefined = await answer(place(VIDEOS).get(id));
    if (!dance || !stored) return null;
    const video = stored instanceof Blob ? stored : new Blob([stored.bytes], { type: stored.type });
    return { video, duration: dance.duration, settings: dance.settings };
  });

/** Puts a dance first in the list. Apart from opening it, so that a full phone can't keep a dance closed. */
export const markUsed = (id: string) => change(id, { usedAt: Date.now() });

export const saveSettings = (id: string, settings: Settings) => change(id, { settings });

export const renameDance = (id: string, name: string) => change(id, { name });

export const savePicture = (id: string, picture: string) =>
  inStorage([DANCES, PICTURES], "readwrite", async (place) => {
    // The dance can be deleted while its picture is being made.
    if (await answer(place(DANCES).getKey(id))) await answer(place(PICTURES).put(picture, id));
  });

/** Deletes a dance and everything kept for it, which frees the space its video used. */
export const deleteDance = (id: string) =>
  inStorage([DANCES, PICTURES, VIDEOS], "readwrite", async (place) => {
    await Promise.all([DANCES, PICTURES, VIDEOS].map((name) => answer(place(name).delete(id))));
  });
