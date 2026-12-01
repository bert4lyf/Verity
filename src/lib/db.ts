import Dexie, { type Table } from 'dexie';
import type { Batch, MediaBlob, StageRecord, SyncQueueItem } from '../types';

class SheaPassportDatabase extends Dexie {
  batches!: Table<Batch, string>;
  stageRecords!: Table<StageRecord, string>;
  mediaBlobs!: Table<MediaBlob, string>;
  syncQueue!: Table<SyncQueueItem, string>;

  constructor() {
    super('shea-batch-passport');
    this.version(1).stores({
      batches: 'id, code, cooperativeId, status, syncStatus, createdAt',
      stageRecords: 'id, batchId, stage, capturedAt',
      mediaBlobs: 'id, batchId, mediaType, createdAt',
      syncQueue: 'id, entityType, entityId, status, createdAt',
    });
  }
}

export const db = new SheaPassportDatabase();
