import { liveQuery } from 'dexie';
import { db } from '../db';
import type { Batch } from '../../types';
import {
  isDeviceOnline,
  subscribeToConnectivity,
  SYNC_STATUS_CHANNEL,
} from './connectivity';
import { createSyncProvider, type SyncProvider } from './provider';

const STALE_SYNC_MS = 60_000;
const RETRY_BASE_MS = 1_000;
const RETRY_MAX_MS = 30_000;
const RUN_INTERVAL_MS = 5_000;

type EventSource = {
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
};

type VisibilityEventSource = EventSource & {
  readonly visibilityState: string;
};

type SyncLockManager = Pick<LockManager, 'request'>;

type SyncRunnerOptions = {
  provider?: SyncProvider;
  online?: () => boolean;
  now?: () => number;
  lockManager?: SyncLockManager | null;
  connectivity?: {
    subscribe(listener: (state: 'online' | 'offline') => void): () => void;
  };
  windowTarget?: EventSource;
  documentTarget?: VisibilityEventSource;
  broadcast?: (batchId: string) => void;
  intervalMs?: number;
};

function browserWindow(): EventSource | undefined {
  if (typeof window === 'undefined') {
    return undefined;
  }
  return {
    addEventListener: (type, listener) =>
      window.addEventListener(type, listener),
    removeEventListener: (type, listener) =>
      window.removeEventListener(type, listener),
  };
}

function browserDocument(): VisibilityEventSource | undefined {
  if (typeof document === 'undefined') {
    return undefined;
  }
  return {
    get visibilityState() {
      return document.visibilityState;
    },
    addEventListener: (type, listener) =>
      document.addEventListener(type, listener),
    removeEventListener: (type, listener) =>
      document.removeEventListener(type, listener),
  };
}

function browserLockManager(): SyncLockManager | undefined {
  if (typeof navigator === 'undefined' || !navigator.locks) {
    return undefined;
  }
  return navigator.locks;
}

async function writeSyncState(
  batchId: string,
  update: (batch: Batch) => Batch | undefined,
): Promise<boolean> {
  return db.transaction('rw', db.batches, async () => {
    const batch = await db.batches.get(batchId);
    if (!batch) {
      return false;
    }
    const updated = update(batch);
    if (!updated) {
      return false;
    }
    await db.batches.put(updated);
    return true;
  });
}

function withoutSyncStartedAt(batch: Batch): Batch {
  const updated = { ...batch };
  delete updated.syncStartedAt;
  return updated;
}

export async function recoverStaleSyncingBatches(
  now = Date.now(),
): Promise<number> {
  return db.transaction('rw', db.batches, async () => {
    const syncing = await db.batches
      .where('syncStatus')
      .equals('syncing')
      .toArray();
    const stale = syncing.filter((batch) => {
      const startedAt = batch.syncStartedAt
        ? Date.parse(batch.syncStartedAt)
        : Number.NaN;
      return !Number.isFinite(startedAt) || now - startedAt >= STALE_SYNC_MS;
    });
    for (const batch of stale) {
      await db.batches.put({
        ...withoutSyncStartedAt(batch),
        syncStatus: 'pending',
      });
    }
    return stale.length;
  });
}

export function createSyncRunner(options: SyncRunnerOptions = {}) {
  const provider = options.provider ?? createSyncProvider();
  const online = options.online ?? isDeviceOnline;
  const now = options.now ?? Date.now;
  const lockManager =
    options.lockManager === null
      ? undefined
      : (options.lockManager ?? browserLockManager());
  const connectivity = options.connectivity ?? {
    subscribe: subscribeToConnectivity,
  };
  const windowTarget = options.windowTarget ?? browserWindow();
  const documentTarget = options.documentTarget ?? browserDocument();
  const intervalMs = options.intervalMs ?? RUN_INTERVAL_MS;
  const retryAt = new Map<string, number>();
  const retryCount = new Map<string, number>();

  let running = false;
  let runAgain = false;
  let started = false;
  let hasPending = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pendingSubscription: { unsubscribe(): void } | undefined;
  let stopConnectivity: (() => void) | undefined;
  let channel: BroadcastChannel | undefined;
  const broadcast =
    options.broadcast ??
    ((batchId: string) => {
      channel?.postMessage({ type: 'batch-sync-status', batchId });
    });

  function isVisible(): boolean {
    return documentTarget?.visibilityState !== 'hidden';
  }

  function clearTimer() {
    if (timer !== undefined) {
      clearTimeout(timer);
      timer = undefined;
    }
  }

  function scheduleTimer() {
    clearTimer();
    if (!started || !hasPending || !online() || !isVisible()) {
      return;
    }
    timer = setTimeout(() => {
      timer = undefined;
      void run();
      scheduleTimer();
    }, intervalMs);
  }

  async function markPending(batchId: string): Promise<void> {
    const updated = await writeSyncState(batchId, (batch) => ({
      ...withoutSyncStartedAt(batch),
      syncStatus: 'pending',
    }));
    if (updated) {
      broadcast(batchId);
    }
  }

  async function processBatch(batchId: string): Promise<void> {
    const deferredUntil = retryAt.get(batchId) ?? 0;
    if (deferredUntil > now()) {
      return;
    }
    if (!online()) {
      return;
    }

    const beganAt = new Date(now()).toISOString();
    const startedSync = await writeSyncState(batchId, (batch) =>
      batch.syncStatus === 'pending'
        ? { ...batch, syncStatus: 'syncing', syncStartedAt: beganAt }
        : undefined,
    );
    if (!startedSync) {
      return;
    }
    const current = await db.batches.get(batchId);
    if (!current || current.syncStatus !== 'syncing') {
      return;
    }
    broadcast(batchId);

    try {
      await provider.syncBatch(batchId);
      if (!online()) {
        await markPending(batchId);
        return;
      }
      const completedAt = new Date(now()).toISOString();
      const updated = await writeSyncState(batchId, (batch) =>
        batch.syncStatus === 'syncing'
          ? {
              ...withoutSyncStartedAt(batch),
              syncStatus: 'synced',
              syncedAt: completedAt,
            }
          : undefined,
      );
      if (updated) {
        retryAt.delete(batchId);
        retryCount.delete(batchId);
        broadcast(batchId);
      }
    } catch (error) {
      console.error(`Simulated sync failed for batch ${batchId}.`, error);
      await markPending(batchId);
      const attempts = (retryCount.get(batchId) ?? 0) + 1;
      retryCount.set(batchId, attempts);
      const delay = Math.min(RETRY_BASE_MS * 2 ** (attempts - 1), RETRY_MAX_MS);
      retryAt.set(batchId, now() + delay);
    }
  }

  async function runUnlocked(): Promise<void> {
    if (!online() || !isVisible()) {
      return;
    }
    await recoverStaleSyncingBatches(now());
    const pending = await db.batches
      .where('syncStatus')
      .equals('pending')
      .toArray();
    for (const batch of pending) {
      if (!online() || !isVisible()) {
        break;
      }
      await processBatch(batch.id);
    }
  }

  async function run(): Promise<void> {
    if (!started || !online() || !isVisible()) {
      return;
    }
    if (running) {
      runAgain = true;
      return;
    }
    running = true;
    try {
      if (lockManager) {
        await lockManager.request(
          'shea-passport-sync',
          { mode: 'exclusive', ifAvailable: true },
          async (lock) => {
            if (lock) {
              await runUnlocked();
            }
          },
        );
      } else {
        await runUnlocked();
      }
    } catch (error) {
      console.error('Sync runner failed.', error);
    } finally {
      running = false;
      scheduleTimer();
      if (runAgain) {
        runAgain = false;
        void run();
      }
    }
  }

  function handleVisibilityOrFocus() {
    if (isVisible()) {
      void run();
      scheduleTimer();
    } else {
      clearTimer();
    }
  }

  function handleBroadcast(event: MessageEvent<unknown>) {
    if (
      typeof event.data === 'object' &&
      event.data !== null &&
      'type' in event.data &&
      event.data.type === 'batch-sync-status'
    ) {
      void run();
    }
  }

  async function start(): Promise<void> {
    if (started) {
      return;
    }
    started = true;
    await recoverStaleSyncingBatches(now());
    pendingSubscription = liveQuery(() =>
      db.batches.where('syncStatus').anyOf(['pending', 'syncing']).count(),
    ).subscribe({
      next: (count) => {
        hasPending = count > 0;
        if (hasPending) {
          void run();
        }
        scheduleTimer();
      },
      error: (error: unknown) => {
        console.error('Sync runner pending query failed.', error);
      },
    });
    stopConnectivity = connectivity?.subscribe((state) => {
      if (state === 'online') {
        retryAt.clear();
        retryCount.clear();
        void run();
      }
      scheduleTimer();
    });
    windowTarget?.addEventListener('focus', handleVisibilityOrFocus);
    documentTarget?.addEventListener(
      'visibilitychange',
      handleVisibilityOrFocus,
    );
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(SYNC_STATUS_CHANNEL);
      channel.addEventListener('message', handleBroadcast);
    }
    void run();
  }

  function stop(): void {
    if (!started) {
      return;
    }
    started = false;
    pendingSubscription?.unsubscribe();
    pendingSubscription = undefined;
    stopConnectivity?.();
    stopConnectivity = undefined;
    windowTarget?.removeEventListener('focus', handleVisibilityOrFocus);
    documentTarget?.removeEventListener(
      'visibilitychange',
      handleVisibilityOrFocus,
    );
    channel?.removeEventListener('message', handleBroadcast);
    channel?.close();
    channel = undefined;
    clearTimer();
  }

  return { start, stop, run };
}

const appSyncRunner = createSyncRunner();

export async function startSyncRunner(): Promise<void> {
  await appSyncRunner.start();
}
