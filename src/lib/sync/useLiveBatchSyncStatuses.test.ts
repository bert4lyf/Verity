import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { db } from '../db';
import type { Batch, SyncStatus } from '../../types';
import { subscribeToLiveBatchSyncStatuses } from './useLiveBatchSyncStatuses';

const batch: Batch = {
  id: 'live-status-test',
  code: 'TST-0000-AA',
  cooperativeId: 'local',
  status: 'packed',
  netWeightKg: 1,
  containerCount: 1,
  grade: 'A',
  region: 'Northern',
  memberCount: 1,
  trustLevel: 'self_declared',
  createdAt: '2026-12-01T00:00:00.000Z',
  syncStatus: 'pending',
};

afterEach(async () => {
  await db.batches.clear();
});

describe('live batch sync statuses', () => {
  it('emits status changes from Dexie without a page reload', async () => {
    await db.batches.put(batch);
    let stop: () => void = () => undefined;
    let observedStatus: SyncStatus | undefined;
    const updatedStatus = new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => {
        stop();
        reject(new Error('Live status did not update.'));
      }, 2_000);
      stop = subscribeToLiveBatchSyncStatuses([batch.id], (statuses) => {
        observedStatus = statuses[batch.id];
        if (statuses[batch.id] === 'synced') {
          clearTimeout(timeout);
          stop();
          resolve();
        }
      });
    });

    await db.batches.update(batch.id, { syncStatus: 'synced' });
    await updatedStatus;
    expect(observedStatus).toBe('synced');
  });
});
