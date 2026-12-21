"use client";

import { getLocalDb } from "@/lib/db/client/client";
import { buildExportFile } from "@/lib/db/client/data/diagnostics/db-export";
import { logChatDebug } from "@/lib/utils/chat-debug-log";

// A second copy outside the OPFS pool. The pool has lost its only file on
// phones and on Windows (2026-12-20), and an empty database cannot be undone.
const DB_NAME = "unorouter-auto-backup";
const STORE = "backups";
const MAX_BYTES = 150 * 1024 * 1024;
const MIN_AGE_MS = 20 * 60 * 60 * 1000;
const BOOT_DELAY_MS = 60_000;

type Slot = "latest" | "previous";

export type AutoBackupCounts = {
  conversations: number;
  characters: number;
  lorebooks: number;
  presets: number;
};

export type AutoBackupMeta = {
  ts: number;
  release: string;
  bytes: number;
  counts: AutoBackupCounts;
};

type AutoBackupRecord = AutoBackupMeta & { blob: Blob };

// A database that exists without the store (opened elsewhere without an
// upgrade) is bumped one version so the store gets created.
function openDb(version?: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, version);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE))
        req.result.createObjectStore(STORE);
    };
    req.onsuccess = () => {
      const db = req.result;
      if (db.objectStoreNames.contains(STORE)) return resolve(db);
      const next = db.version + 1;
      db.close();
      openDb(next).then(resolve, reject);
    };
    req.onerror = () => reject(req.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> {
  const db = await openDb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req ? req.result : undefined);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

function isRecord(v: unknown): v is AutoBackupRecord {
  return (
    typeof v === "object" &&
    v !== null &&
    "blob" in v &&
    v.blob instanceof Blob &&
    "ts" in v &&
    typeof v.ts === "number"
  );
}

async function readRecord(slot: Slot): Promise<AutoBackupRecord | null> {
  const v = await withStore<unknown>("readonly", (s) => s.get(slot));
  return isRecord(v) ? v : null;
}

export async function readAutoBackupMeta(): Promise<AutoBackupMeta | null> {
  if (typeof indexedDB === "undefined") return null;
  const rec = await readRecord("latest").catch(() => null);
  if (!rec) return null;
  return {
    ts: rec.ts,
    release: rec.release,
    bytes: rec.bytes,
    counts: rec.counts,
  };
}

async function readCounts(): Promise<AutoBackupCounts | null> {
  const local = await getLocalDb();
  if (!local) return null;
  const res = await local.exec(
    "SELECT (SELECT COUNT(*) FROM conversations), (SELECT COUNT(*) FROM characters), (SELECT COUNT(*) FROM lorebooks), (SELECT COUNT(*) FROM sampling_presets)",
    [],
    "all",
  );
  const row = res.rows[0] ?? [];
  const n = (i: number) => Number(row[i] ?? 0);
  return {
    conversations: n(0),
    characters: n(1),
    lorebooks: n(2),
    presets: n(3),
  };
}

export async function runAutoBackup(): Promise<AutoBackupMeta | null> {
  const counts = await readCounts();
  const total = counts
    ? counts.conversations +
      counts.characters +
      counts.lorebooks +
      counts.presets
    : 0;
  // An empty database must never replace a backup that still holds data.
  if (!counts || total === 0) {
    logChatDebug("db.autobackup.skipped", { reason: "empty" });
    return null;
  }
  const built = await buildExportFile(
    {
      includeChats: true,
      includeRequestLogs: false,
      includeMedia: true,
      directFromDisk: false,
    },
    { chatMedia: false },
  );
  try {
    if (built.file.size > MAX_BYTES) {
      logChatDebug("db.autobackup.skipped", {
        reason: "too_large",
        bytes: built.file.size,
      });
      return null;
    }
    const record: AutoBackupRecord = {
      ts: Date.now(),
      release: process.env.NEXT_PUBLIC_RELEASE_VERSION ?? "dev",
      bytes: built.file.size,
      counts,
      blob: built.file,
    };
    const prev = await readRecord("latest");
    await withStore("readwrite", (s) => {
      if (prev) s.put(prev, "previous");
      s.put(record, "latest");
    });
    logChatDebug("db.autobackup.done", { bytes: record.bytes, ...counts });
    return {
      ts: record.ts,
      release: record.release,
      bytes: record.bytes,
      counts,
    };
  } finally {
    await built.cleanup();
  }
}

let scheduled = false;

export function scheduleAutoBackup(): void {
  if (scheduled || typeof indexedDB === "undefined") return;
  scheduled = true;
  setTimeout(() => {
    if (document.visibilityState !== "visible") {
      scheduled = false;
      return;
    }
    void readAutoBackupMeta()
      .then((meta) =>
        meta && Date.now() - meta.ts < MIN_AGE_MS ? null : runAutoBackup(),
      )
      .catch((err) =>
        logChatDebug("db.autobackup.error", {
          error: String(err).slice(0, 200),
        }),
      );
  }, BOOT_DELAY_MS);
}

export async function restoreAutoBackup(slot: Slot = "latest") {
  const rec = await readRecord(slot);
  if (!rec) throw new Error("No automatic backup on this device");
  logChatDebug("db.autobackup.restore", { slot, ts: rec.ts, ...rec.counts });
  const { importDatabaseBuffer } =
    await import("@/lib/db/client/transfer/transfer");
  return importDatabaseBuffer(await rec.blob.arrayBuffer(), "merge");
}

export async function deleteAutoBackups(): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
  logChatDebug("db.autobackup.deleted");
}
