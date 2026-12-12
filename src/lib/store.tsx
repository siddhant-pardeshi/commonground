"use client";
/**
 * The device store.
 *
 * Everything a person does is kept in this browser: the state document in
 * IndexedDB (localStorage as a fallback, memory as a last resort) and photos
 * in a separate media store. Nothing leaves the device, so the interface has
 * to describe this as a device-only demo and never as live collaboration.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { nowIso } from "./format";
import { createSeedState } from "./seed";
import type { AppState } from "./types";

/** starting: loading. device: saved in this browser. memory: here until the tab closes. */
export type StorageMode = "starting" | "device" | "memory";

interface StoreValue {
  /** Null until the saved state has been read. */
  state: AppState | null;
  mode: StorageMode;
  /** Apply a change. Call with a function from `lib/actions`. */
  update: (recipe: (state: AppState) => AppState) => void;
  /** Back to the sample content, after the caller has asked for confirmation. */
  reset: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

const DB_NAME = "commonground";
const STATE_STORE = "state";
const MEDIA_STORE = "media";
const STATE_KEY = "app";
const LOCAL_FALLBACK_KEY = "commonground.state";
const WRITE_DELAY_MS = 250;

function request<T>(op: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    op.onsuccess = () => resolve(op.result);
    op.onerror = () => reject(op.error);
  });
}

function finished(tr: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tr.oncomplete = () => resolve();
    tr.onerror = () => reject(tr.error);
    tr.onabort = () => reject(tr.error);
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STATE_STORE)) db.createObjectStore(STATE_STORE);
        if (!db.objectStoreNames.contains(MEDIA_STORE)) db.createObjectStore(MEDIA_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error);
      };
    });
  }
  return dbPromise;
}

/** A saved document is only reused if it has the shape this version expects. */
function isUsable(value: unknown): value is AppState {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<AppState>;
  return (
    v.version === 1 &&
    !!v.profile &&
    typeof v.profile.demoMode === "boolean" &&
    Array.isArray(v.profile.blockedIds) &&
    !!v.tour &&
    Array.isArray(v.tour.done) &&
    [v.campaigns, v.quotes, v.pledges, v.suppliers, v.observations, v.issues, v.spaces, v.bookings, v.listings, v.claims, v.events, v.intents, v.groups, v.concerns, v.pairs, v.flags].every(Array.isArray)
  );
}

async function readFromDb<T>(store: string, key: string): Promise<T> {
  const db = await openDb();
  return request(db.transaction(store, "readonly").objectStore(store).get(key)) as Promise<T>;
}

async function writeToDb(store: string, key: string, value: unknown): Promise<void> {
  const db = await openDb();
  const tr = db.transaction(store, "readwrite");
  tr.objectStore(store).put(value, key);
  await finished(tr);
}

async function loadState(): Promise<{ state: AppState; mode: StorageMode }> {
  try {
    const stored = await readFromDb<AppState>(STATE_STORE, STATE_KEY);
    return { state: isUsable(stored) ? stored : createSeedState(nowIso()), mode: "device" };
  } catch {
    try {
      const raw = window.localStorage.getItem(LOCAL_FALLBACK_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      return { state: isUsable(parsed) ? parsed : createSeedState(nowIso()), mode: "device" };
    } catch {
      return { state: createSeedState(nowIso()), mode: "memory" };
    }
  }
}

/** Returns false when the state could not be saved anywhere. */
async function persistState(state: AppState): Promise<boolean> {
  try {
    await writeToDb(STATE_STORE, STATE_KEY, state);
    return true;
  } catch {
    try {
      window.localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }
}

/* ------------------------------------------------------------------ */
/* Photos                                                              */
/* ------------------------------------------------------------------ */

/** Keeps a photo on this device and returns the key to store on a record. */
export async function saveMedia(dataUrl: string): Promise<string> {
  const id = `m_${nowIso().replace(/[^0-9]/g, "").slice(-14)}${dataUrl.length.toString(36)}`;
  await writeToDb(MEDIA_STORE, id, dataUrl);
  return id;
}

export async function readMedia(id: string): Promise<string | null> {
  try {
    const value = await readFromDb<string>(MEDIA_STORE, id);
    return typeof value === "string" ? value : null;
  } catch {
    return null;
  }
}

/** The stored photo for a record, once it has been read from the device. */
export function useMedia(id?: string): string | undefined {
  // The key travels with the value, so a photo read for one record is never shown for another.
  const [entry, setEntry] = useState<{ id: string; url?: string } | null>(null);
  useEffect(() => {
    let alive = true;
    if (!id) return;
    readMedia(id).then((url) => {
      if (alive) setEntry({ id, url: url ?? undefined });
    });
    return () => {
      alive = false;
    };
  }, [id]);
  return entry && entry.id === id ? entry.url : undefined;
}

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [mode, setMode] = useState<StorageMode>("starting");
  const latest = useRef<AppState | null>(null);
  const pending = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    loadState().then((loaded) => {
      if (!alive) return;
      latest.current = loaded.state;
      setState(loaded.state);
      setMode(loaded.mode);
    });
    return () => {
      alive = false;
    };
  }, []);

  const flush = useCallback(() => {
    if (pending.current !== null) {
      window.clearTimeout(pending.current);
      pending.current = null;
    }
    const snapshot = latest.current;
    if (!snapshot) return;
    void persistState(snapshot).then((saved) => {
      if (!saved) setMode("memory");
    });
  }, []);

  // Write soon after a change, and at once when the page is being left or hidden.
  useEffect(() => {
    const onHide = () => flush();
    window.addEventListener("pagehide", onHide);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [flush]);

  /** Sets the state and makes sure it reaches the device shortly after. */
  const commit = useCallback((next: AppState) => {
    latest.current = next;
    setState(next);
    if (pending.current !== null) window.clearTimeout(pending.current);
    pending.current = window.setTimeout(() => {
      pending.current = null;
      void persistState(next).then((saved) => {
        if (!saved) setMode("memory");
      });
    }, WRITE_DELAY_MS);
  }, []);

  const update = useCallback(
    (recipe: (current: AppState) => AppState) => {
      const current = latest.current;
      if (!current) return;
      const next = recipe(current);
      if (next === current) return;
      commit(next);
    },
    [commit],
  );

  const reset = useCallback(() => {
    const current = latest.current;
    if (!current) return;
    commit(createSeedState(nowIso(), current.profile));
  }, [commit]);

  const value = useMemo<StoreValue>(() => ({ state, mode, update, reset }), [state, mode, update, reset]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/** The store. `state` is null for the first moment while the device is read. */
export function useStore(): StoreValue {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore must be used inside <StoreProvider>.");
  return store;
}
