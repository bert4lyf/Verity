import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { db, SheaPassportDatabase } from './db';
import {
  createBatch,
  finishPacking,
  getNextIncompleteStage,
  reserveStickerCode,
  saveStage,
} from './batches';
import { generateNextCode, validateCode } from './code';
import { verifyEvidence } from './evidence';
import type { CooperativeProfile } from '../types';

const profile: CooperativeProfile = {
  id: 'local',
  name: 'Test Cooperative',
  region: 'Northern',
  prefix: 'TST',
  createdAt: new Date().toISOString(),
};

describe('offline batch persistence', () => {
  beforeEach(async () => {
    await db.transaction(
      'rw',
      db.batches,
      db.stageRecords,
      db.mediaBlobs,
      async () => {
        await db.batches.clear();
        await db.stageRecords.clear();
        await db.mediaBlobs.clear();
      },
    );
  });

  it('saves and resumes at the next incomplete stage', async () => {
    const batch = await createBatch(profile);
    expect(await getNextIncompleteStage(batch.id)).toBe('source');

    await saveStage(
      batch,
      'source',
      {
        village: 'Example',
        quantity: 3,
        unit: 'bags',
        collectionDate: '2026-12-01',
      },
      [],
    );

    const resumedBatch = await db.batches.get(batch.id);
    expect(resumedBatch?.id).toBe(batch.id);
    expect(await getNextIncompleteStage(batch.id)).toBe('drying');
    expect(
      (await db.stageRecords.where('batchId').equals(batch.id).first())?.data
        .village,
    ).toBe('Example');
  });

  it('completes and packs a photo-backed batch entirely on-device', async () => {
    const batch = await createBatch(profile);
    await saveStage(
      batch,
      'source',
      {
        area: 'Example village',
        quantity: 3,
        unit: 'bags',
        collectionDate: '2026-12-01',
      },
      [],
    );
    const photo = () => ({
      blob: new Blob(['photo bytes']),
      mediaType: 'photo' as const,
      previewUrl: 'blob:local-test',
    });
    await saveStage(batch, 'drying', { dryingStart: '2026-12-01' }, [photo()]);
    await saveStage(batch, 'roasting', { roastingDuration: 20 }, [photo()]);
    await saveStage(batch, 'kneading_boiling', {}, [photo()]);
    const code = await generateNextCode(profile);
    await reserveStickerCode(batch.id, code);
    const anotherBatch = await createBatch(profile);
    await expect(reserveStickerCode(anotherBatch.id, code)).rejects.toThrow(
      'duplicate_code',
    );
    await saveStage(
      batch,
      'packing',
      {
        netWeightKg: 12.5,
        containerCount: 1,
        containerType: 'bucket',
        grade: 'A',
        memberCount: 8,
      },
      [photo()],
    );

    const packed = await finishPacking(batch.id, {
      netWeightKg: 12.5,
      containerCount: 1,
      containerType: 'bucket',
      grade: 'A',
      memberCount: 8,
    });
    const records = await db.stageRecords
      .where('batchId')
      .equals(batch.id)
      .toArray();
    const packingPhoto = records.find(
      (record) => record.stage === 'packing' && record.localMediaId,
    );
    if (!packingPhoto?.localMediaId) {
      throw new Error('Packing photo was not persisted.');
    }

    expect(validateCode(packed.code).valid).toBe(true);
    expect(packed.status).toBe('packed');
    expect(packed.trustLevel).toBe('evidence_backed');
    expect(packed.syncStatus).toBe('pending');
    expect(await verifyEvidence(packingPhoto.localMediaId)).toBe(true);
    await expect(saveStage(packed, 'source', {}, [])).rejects.toThrow(
      'batch_locked',
    );
  });

  it('preserves Phase 0 records when upgrading the Dexie schema', async () => {
    const name = 'shea-passport-upgrade-test';
    const legacy = new Dexie(name);
    legacy.version(1).stores({
      batches: 'id, code, cooperativeId, status, syncStatus, createdAt',
      stageRecords: 'id, batchId, stage, capturedAt',
      mediaBlobs: 'id, batchId, mediaType, createdAt',
      syncQueue: 'id, entityType, entityId, status, createdAt',
    });
    await legacy.table('batches').put({
      id: 'legacy-batch',
      code: '',
      cooperativeId: 'legacy-coop',
      status: 'in_progress',
      netWeightKg: 0,
      containerCount: 0,
      grade: 'unsure',
      region: 'Northern',
      memberCount: 0,
      trustLevel: 'self_declared',
      createdAt: new Date().toISOString(),
      syncStatus: 'pending',
    });
    legacy.close();

    const upgraded = new SheaPassportDatabase(name);
    const retained = await upgraded.batches.get('legacy-batch');
    expect(retained?.id).toBe('legacy-batch');
    expect(await upgraded.cooperativeProfile.count()).toBe(0);
    upgraded.close();
    await Dexie.delete(name);
  });
});
