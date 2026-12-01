import Dexie, { type Table } from 'dexie';
import type {
  Batch,
  CodeCounter,
  CooperativeProfile,
  MediaBlob,
  StageRecord,
  SyncQueueItem,
} from '../types';

export class SheaPassportDatabase extends Dexie {
  batches!: Table<Batch, string>;
  stageRecords!: Table<StageRecord, string>;
  mediaBlobs!: Table<MediaBlob, string>;
  syncQueue!: Table<SyncQueueItem, string>;
  cooperativeProfile!: Table<CooperativeProfile, string>;
  codeCounter!: Table<CodeCounter, string>;

  constructor(databaseName = 'shea-batch-passport') {
    super(databaseName);
    this.version(1).stores({
      batches: 'id, code, cooperativeId, status, syncStatus, createdAt',
      stageRecords: 'id, batchId, stage, capturedAt',
      mediaBlobs: 'id, batchId, mediaType, createdAt',
      syncQueue: 'id, entityType, entityId, status, createdAt',
    });
    this.version(2).stores({
      batches: 'id, code, cooperativeId, status, syncStatus, createdAt',
      stageRecords:
        'id, batchId, stage, capturedAt, skipped, localMediaId, [batchId+stage]',
      mediaBlobs: 'id, batchId, stageRecordId, mediaType, createdAt',
      syncQueue: 'id, entityType, entityId, status, createdAt',
      cooperativeProfile: 'id, prefix',
      codeCounter: 'cooperativeId, nextNumber',
    });
  }
}

export const db = new SheaPassportDatabase();
