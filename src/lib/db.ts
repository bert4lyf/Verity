import Dexie, { type Table } from 'dexie';
import type {
  Batch,
  CodeCounter,
  CooperativeProfile,
  LanguagePreference,
  MediaBlob,
  StageRecord,
  SyncQueueItem,
} from '../types';
import type { LocaleCode } from '../i18n/locales';

export class SheaPassportDatabase extends Dexie {
  batches!: Table<Batch, string>;
  stageRecords!: Table<StageRecord, string>;
  mediaBlobs!: Table<MediaBlob, string>;
  syncQueue!: Table<SyncQueueItem, string>;
  cooperativeProfile!: Table<CooperativeProfile | LanguagePreference, string>;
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
    this.version(3).stores({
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

export async function getCooperativeProfile(): Promise<
  CooperativeProfile | undefined
> {
  const record = await db.cooperativeProfile.get('local');
  return record && 'name' in record ? record : undefined;
}

export async function getPreferredLanguage(): Promise<string | undefined> {
  const [profile, preference] = await Promise.all([
    db.cooperativeProfile.get('local'),
    db.cooperativeProfile.get('language-preference'),
  ]);
  return profile?.language ?? preference?.language;
}

export async function saveLanguagePreference(
  language: LocaleCode,
): Promise<void> {
  const profile = await db.cooperativeProfile.get('local');
  if (profile && 'name' in profile) {
    await db.cooperativeProfile.put({ ...profile, language });
    return;
  }
  await db.cooperativeProfile.put({ id: 'language-preference', language });
}

export async function saveCooperativeProfile(
  profile: CooperativeProfile,
): Promise<void> {
  await db.transaction('rw', db.cooperativeProfile, async () => {
    await db.cooperativeProfile.put(profile);
    await db.cooperativeProfile.delete('language-preference');
  });
}
