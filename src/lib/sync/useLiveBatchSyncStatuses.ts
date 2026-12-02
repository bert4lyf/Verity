import { liveQuery } from 'dexie';
import { useEffect, useState } from 'react';
import { db } from '../db';
import type { Batch, SyncStatus } from '../../types';
import { SYNC_STATUS_CHANNEL } from './connectivity';

export function subscribeToLiveBatchSyncStatuses(
  batchIds: readonly string[],
  onChange: (statuses: Readonly<Record<string, SyncStatus>>) => void,
): () => void {
  if (batchIds.length === 0) {
    onChange({});
    return () => undefined;
  }

  const ids = [...batchIds];
  const notify = (batches: Array<Batch | undefined>) => {
    onChange(
      Object.fromEntries(
        batches.flatMap((batch) =>
          batch ? [[batch.id, batch.syncStatus] as const] : [],
        ),
      ),
    );
  };
  const subscription = liveQuery(() => db.batches.bulkGet(ids)).subscribe({
    next: notify,
    error: (error: unknown) => {
      console.error('Live batch sync status query failed.', error);
    },
  });
  let channel: BroadcastChannel | undefined;
  const handleBroadcast = (event: MessageEvent<unknown>) => {
    if (
      typeof event.data === 'object' &&
      event.data !== null &&
      'type' in event.data &&
      event.data.type === 'batch-sync-status' &&
      'batchId' in event.data &&
      typeof event.data.batchId === 'string' &&
      ids.includes(event.data.batchId)
    ) {
      void db.batches
        .bulkGet(ids)
        .then(notify)
        .catch((error: unknown) => {
          console.error('Cross-tab sync status refresh failed.', error);
        });
    }
  };
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(SYNC_STATUS_CHANNEL);
    channel.addEventListener('message', handleBroadcast);
  }
  return () => {
    subscription.unsubscribe();
    channel?.removeEventListener('message', handleBroadcast);
    channel?.close();
  };
}

export function useLiveBatchSyncStatuses(
  batchIds: readonly string[],
): Readonly<Record<string, SyncStatus>> {
  const batchIdsKey = batchIds.join('\0');
  const [statuses, setStatuses] = useState<Record<string, SyncStatus>>({});

  useEffect(() => {
    const ids = batchIdsKey ? batchIdsKey.split('\0') : [];
    if (ids.length === 0) {
      setStatuses({});
      return;
    }

    return subscribeToLiveBatchSyncStatuses(ids, setStatuses);
  }, [batchIdsKey]);

  return statuses;
}
