import { WorkspaceState } from "./types";

export interface DraftSnapshot {
  id: string;
  label: string;
  title: string;
  styleId: string;
  styleName: string;
  score: number;
  errorCount: number;
  savedAt: string;
  state: WorkspaceState;
}

const DB_NAME = "paperpill_history_db";
const STORE_NAME = "snapshots";
const DB_VERSION = 1;
const MAX_SNAPSHOTS = 25;
const FALLBACK_KEY = "paperpill_history_fallback_v1";

function openHistoryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("savedAt", "savedAt", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Could not open IndexedDB"));
  });
}

function readFallback(): DraftSnapshot[] {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    return raw ? (JSON.parse(raw) as DraftSnapshot[]) : [];
  } catch {
    return [];
  }
}

function writeFallback(items: DraftSnapshot[]) {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(items.slice(0, MAX_SNAPSHOTS)));
  } catch {
    // ignore storage quota errors
  }
}

export async function listDraftSnapshots(): Promise<DraftSnapshot[]> {
  try {
    const db = await openHistoryDb();
    return await new Promise<DraftSnapshot[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as DraftSnapshot[]).sort((a, b) =>
          b.savedAt.localeCompare(a.savedAt)
        );
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return readFallback().sort((a, b) => b.savedAt.localeCompare(a.savedAt));
  }
}

export async function saveDraftSnapshot(
  state: WorkspaceState,
  customLabel?: string
): Promise<DraftSnapshot> {
  const snapshot: DraftSnapshot = {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    label: customLabel?.trim() || `${state.styleSpec.shortName} Snapshot`,
    title: state.ast.title,
    styleId: state.styleSpec.id,
    styleName: state.styleSpec.shortName,
    score: state.audit.score,
    errorCount: state.audit.errors.length,
    savedAt: new Date().toISOString(),
    state: JSON.parse(JSON.stringify(state)) as WorkspaceState,
  };

  try {
    const db = await openHistoryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(snapshot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    // Prune older snapshots beyond MAX_SNAPSHOTS
    const all = await listDraftSnapshots();
    if (all.length > MAX_SNAPSHOTS) {
      const toRemove = all.slice(MAX_SNAPSHOTS);
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        toRemove.forEach((s) => store.delete(s.id));
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }
  } catch {
    const current = readFallback();
    writeFallback([snapshot, ...current]);
  }

  return snapshot;
}

export async function deleteDraftSnapshot(id: string): Promise<void> {
  try {
    const db = await openHistoryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    writeFallback(readFallback().filter((s) => s.id !== id));
  }
}
