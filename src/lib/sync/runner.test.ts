import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../db';
import type { Batch } from '../../types';
import { createConnectivityMonitor } from './connectivity';
import { createSyncRunner, recoverStaleSyncingBatches } from './runner';
import type { SyncProvider } from './provider';

const pendingBatch: Batch = {
  id: 'sync-runner-test',
  code: 'TST-0001-FP',
  cooperativeId: 'local',
  status: 'in_progress',
  netWeightKg: 0,
  containerCount: 0,
  grade: 'unsure',
  region: 'Northern',
  memberCount: 0,
  trustLevel: 'self_declared',
  createdAt: '2026-12-01T00:00:00.000Z',
  syncStatus: 'pending',
};

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function createEventTarget() {
  const listeners = new Map<string, Set<() => void>>();
  return {
    addEventListener(type: string, listener: () => void) {
      const callbacks = listeners.get(type) ?? new Set<() => void>();
      callbacks.add(listener);
      listeners.set(type, callbacks);
    },
    removeEventListener(type: string, listener: () => void) {
      listeners.get(type)?.delete(listener);
    },
    dispatch(type: string) {
      listeners.get(type)?.forEach((listener) => listener());
    },
  };
}

async function waitForStatus(
  batchId: string,
  status: Batch['syncStatus'],
): Promise<void> {
  await vi.waitFor(async () => {
    expect((await db.batches.get(batchId))?.syncStatus).toBe(status);
  });
}

beforeEach(async () => {
  await db.batches.clear();
});

describe('simulated sync runner', () => {
  it('keeps pending batches pending while offline', async () => {
    await db.batches.put(pendingBatch);
    const provider: SyncProvider = { syncBatch: vi.fn() };
    const runner = createSyncRunner({ provider, online: () => false });

    await runner.start();
    await new Promise((resolve) => setTimeout(resolve, 20));

    expect((await db.batches.get(pendingBatch.id))?.syncStatus).toBe('pending');
    expect(provider.syncBatch).not.toHaveBeenCalled();
    runner.stop();
  });

  it('syncs pending batches when started online', async () => {
    await db.batches.put(pendingBatch);
    const provider: SyncProvider = {
      syncBatch: vi.fn().mockResolvedValue(undefined),
    };
    const runner = createSyncRunner({ provider, online: () => true });

    await runner.start();
    await waitForStatus(pendingBatch.id, 'synced');

    const synced = await db.batches.get(pendingBatch.id);
    expect(synced?.syncedAt).toBeDefined();
    expect(provider.syncBatch).toHaveBeenCalledOnce();
    runner.stop();
  });

  it('returns to pending if connectivity drops during provider delay', async () => {
    await db.batches.put(pendingBatch);
    let online = true;
    const providerWait = deferred();
    const provider: SyncProvider = {
      syncBatch: vi.fn(() => providerWait.promise),
    };
    const runner = createSyncRunner({ provider, online: () => online });

    await runner.start();
    await vi.waitFor(() => expect(provider.syncBatch).toHaveBeenCalledOnce());
    online = false;
    providerWait.resolve();
    await waitForStatus(pendingBatch.id, 'pending');
    expect((await db.batches.get(pendingBatch.id))?.syncedAt).toBeUndefined();
    runner.stop();
  });

  it('recovers syncing records older than one minute at startup', async () => {
    await db.batches.put({
      ...pendingBatch,
      syncStatus: 'syncing',
      syncStartedAt: new Date(Date.now() - 61_000).toISOString(),
    });

    await expect(recoverStaleSyncingBatches()).resolves.toBe(1);
    const recovered = await db.batches.get(pendingBatch.id);
    expect(recovered?.syncStatus).toBe('pending');
    expect(recovered?.syncStartedAt).toBeUndefined();
  });

  it('does not duplicate simultaneous runner triggers', async () => {
    await db.batches.put(pendingBatch);
    const providerWait = deferred();
    const provider: SyncProvider = {
      syncBatch: vi.fn(() => providerWait.promise),
    };
    const runner = createSyncRunner({ provider, online: () => true });

    await runner.start();
    await vi.waitFor(() => expect(provider.syncBatch).toHaveBeenCalledOnce());
    await Promise.all([runner.run(), runner.run()]);
    expect(provider.syncBatch).toHaveBeenCalledOnce();
    providerWait.resolve();
    await waitForStatus(pendingBatch.id, 'synced');
    runner.stop();
  });

  it('uses browser-style triggers to run when connectivity changes without an online event', async () => {
    await db.batches.put(pendingBatch);
    let online = false;
    const windowTarget = createEventTarget();
    const documentEvents = createEventTarget();
    const documentTarget = {
      ...documentEvents,
      visibilityState: 'visible',
    };
    const connectivity = createConnectivityMonitor({
      isOnline: () => online,
      observePendingWork: (listener) => {
        listener(true);
        return () => undefined;
      },
      windowTarget,
      documentTarget,
      intervalMs: 10,
    });
    const provider: SyncProvider = {
      syncBatch: vi.fn().mockResolvedValue(undefined),
    };
    const runner = createSyncRunner({
      provider,
      online: () => online,
      connectivity,
      windowTarget,
      documentTarget,
    });

    connectivity.start();
    await runner.start();
    online = true;
    await waitForStatus(pendingBatch.id, 'synced');
    expect(provider.syncBatch).toHaveBeenCalledOnce();
    runner.stop();
    connectivity.stop();
  });
});
