import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { hashBlob, verifyEvidence } from './evidence';

describe('evidence integrity', () => {
  beforeEach(async () => {
    await db.transaction('rw', db.stageRecords, db.mediaBlobs, async () => {
      await db.stageRecords.clear();
      await db.mediaBlobs.clear();
    });
  });

  it('hashes identical blobs deterministically', async () => {
    const first = new Blob(['shea evidence']);
    const second = new Blob(['shea evidence']);

    expect(await hashBlob(first)).toBe(await hashBlob(second));
  });

  it('verifies untouched blobs and detects modified blobs', async () => {
    const blob = new Blob(['photo bytes']);
    const hash = await hashBlob(blob);
    await db.stageRecords.add({
      id: 'record-one',
      batchId: 'batch-one',
      stage: 'source',
      mediaType: 'photo',
      localMediaId: 'media-one',
      sha256: hash,
      capturedAt: new Date().toISOString(),
      lat: null,
      lng: null,
      note: '',
      data: {},
      skipped: false,
    });
    await db.mediaBlobs.add({
      id: 'media-one',
      batchId: 'batch-one',
      stageRecordId: 'record-one',
      blob,
      mediaType: 'photo',
      sha256: hash,
      createdAt: new Date().toISOString(),
    });

    expect(await verifyEvidence('media-one')).toBe(true);
    await db.mediaBlobs.update('media-one', {
      blob: new Blob(['tampered bytes']),
    });
    expect(await verifyEvidence('media-one')).toBe(false);
  });
});
