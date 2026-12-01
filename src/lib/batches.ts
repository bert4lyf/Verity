import { db } from './db';
import {
  saveSkippedStage,
  saveStageEvidence,
  type PreparedEvidence,
} from './evidence';
import { normalizeCode, validateCode } from './code';
import { calculateTrustLevel } from './trust';
import type {
  Batch,
  ContainerType,
  CooperativeProfile,
  Grade,
  SkipReason,
  StageData,
  StageName,
  StageRecord,
} from '../types';

export const STAGE_ORDER: readonly StageName[] = [
  'source',
  'drying',
  'roasting',
  'kneading_boiling',
  'packing',
];

function getContainerType(
  value: StageData['containerType'] | undefined,
): ContainerType {
  switch (value) {
    case 'bucket':
    case 'sack':
    case 'tub':
      return value;
    default:
      throw new Error('invalid_container_type');
  }
}

function getGrade(value: StageData['grade'] | undefined): Grade {
  switch (value) {
    case 'A':
    case 'B':
    case 'C':
    case 'unsure':
      return value;
    default:
      throw new Error('invalid_grade');
  }
}

function getPackingNumber(
  value: StageData[string] | undefined,
  options: { minimum: number; integer?: boolean },
): number {
  const parsed = Number(value);
  if (
    !Number.isFinite(parsed) ||
    parsed < options.minimum ||
    (options.integer && !Number.isInteger(parsed))
  ) {
    throw new Error('invalid_packing_data');
  }
  return parsed;
}

function createId(): string {
  return crypto.randomUUID();
}

export async function createBatch(profile: CooperativeProfile): Promise<Batch> {
  const batch: Batch = {
    id: createId(),
    code: '',
    cooperativeId: profile.id,
    status: 'in_progress',
    netWeightKg: 0,
    containerCount: 0,
    grade: 'unsure',
    region: profile.region,
    memberCount: 0,
    trustLevel: 'self_declared',
    createdAt: new Date().toISOString(),
    syncStatus: 'pending',
  };
  await db.batches.add(batch);
  return batch;
}

export async function getBatchStageRecords(
  batchId: string,
): Promise<StageRecord[]> {
  const records = await db.stageRecords
    .where('batchId')
    .equals(batchId)
    .toArray();
  return records.sort((left, right) =>
    left.capturedAt.localeCompare(right.capturedAt),
  );
}

export async function getNextIncompleteStage(
  batchId: string,
): Promise<StageName> {
  const records = await getBatchStageRecords(batchId);
  return (
    STAGE_ORDER.find(
      (stage) => !records.some((record) => record.stage === stage),
    ) ?? 'packing'
  );
}

async function replaceStageRecords(
  batchId: string,
  stage: StageName,
  currentRecords: StageRecord[],
): Promise<void> {
  const keepIds = new Set(currentRecords.map((record) => record.id));
  await db.transaction('rw', db.stageRecords, db.mediaBlobs, async () => {
    const existing = await db.stageRecords
      .where('[batchId+stage]')
      .equals([batchId, stage])
      .toArray();
    const replaced = existing.filter((record) => !keepIds.has(record.id));
    const mediaIds = replaced
      .map((record) => record.localMediaId)
      .filter((id): id is string => id !== null);
    if (mediaIds.length) {
      await db.mediaBlobs.bulkDelete(mediaIds);
    }
    if (replaced.length) {
      await db.stageRecords.bulkDelete(replaced.map((record) => record.id));
    }
  });
}

export async function saveStage(
  batch: Batch,
  stage: StageName,
  data: StageData,
  evidence: PreparedEvidence[],
  onLocationUnavailable?: () => void,
): Promise<void> {
  if (batch.status === 'packed') {
    throw new Error('batch_locked');
  }

  const records = await saveStageEvidence({
    batchId: batch.id,
    stage,
    evidence,
    data,
    ...(onLocationUnavailable ? { onLocationUnavailable } : {}),
  });
  await replaceStageRecords(batch.id, stage, records);
}

export async function skipBatchStage(
  batch: Batch,
  stage: StageName,
  reason: SkipReason,
): Promise<void> {
  if (batch.status === 'packed' || stage === 'packing') {
    throw new Error('batch_locked');
  }

  const record = await saveSkippedStage(batch.id, stage, reason);
  await replaceStageRecords(batch.id, stage, [record]);
}

export async function reserveStickerCode(
  batchId: string,
  input: string,
): Promise<string> {
  const validation = validateCode(input);
  if (!validation.valid) {
    throw new Error(validation.reason ?? 'invalid_format');
  }
  const code = normalizeCode(input);

  return db.transaction('rw', db.batches, async () => {
    const batch = await db.batches.get(batchId);
    if (!batch || batch.status === 'packed') {
      throw new Error('batch_locked');
    }
    if (batch.code && batch.code !== code) {
      throw new Error('code_already_reserved');
    }
    const duplicate = await db.batches
      .where('code')
      .equals(code)
      .filter((other) => other.id !== batchId)
      .count();
    if (duplicate) {
      throw new Error('duplicate_code');
    }
    await db.batches.update(batchId, { code });
    return code;
  });
}

export async function reserveGeneratedCode(
  batchId: string,
  profile: CooperativeProfile,
  generate: (profile: CooperativeProfile) => Promise<string>,
): Promise<string> {
  const batch = await db.batches.get(batchId);
  if (!batch || batch.status === 'packed') {
    throw new Error('batch_locked');
  }
  if (batch.code) {
    return batch.code;
  }

  const code = await generate(profile);
  await db.batches.update(batchId, { code });
  return code;
}

export async function finishPacking(
  batchId: string,
  data: StageData,
): Promise<Batch> {
  return db.transaction('rw', db.batches, db.stageRecords, async () => {
    const batch = await db.batches.get(batchId);
    if (!batch) {
      throw new Error('batch_missing');
    }
    if (batch.status === 'packed') {
      return batch;
    }
    if (!validateCode(batch.code).valid) {
      throw new Error('invalid_checksum');
    }

    const records = await db.stageRecords
      .where('batchId')
      .equals(batchId)
      .toArray();
    const completed = STAGE_ORDER.every((stage) =>
      stage === 'packing'
        ? records.some(
            (record) =>
              record.stage === 'packing' &&
              record.mediaType === 'photo' &&
              record.localMediaId !== null,
          )
        : records.some((record) => record.stage === stage),
    );
    if (!completed) {
      throw new Error('stages_incomplete');
    }

    const updated: Batch = {
      ...batch,
      status: 'packed',
      netWeightKg: getPackingNumber(data.netWeightKg, { minimum: 0.01 }),
      containerCount: getPackingNumber(data.containerCount, {
        minimum: 1,
        integer: true,
      }),
      containerType: getContainerType(data.containerType),
      grade: getGrade(data.grade),
      memberCount: getPackingNumber(data.memberCount, {
        minimum: 0,
        integer: true,
      }),
      trustLevel: calculateTrustLevel(records),
      syncStatus: 'pending',
    };
    await db.batches.put(updated);
    return updated;
  });
}

export async function getBatchOrThrow(batchId: string): Promise<Batch> {
  const batch = await db.batches.get(batchId);
  if (!batch) {
    throw new Error('batch_missing');
  }
  return batch;
}
