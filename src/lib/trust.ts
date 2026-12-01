import type { StageRecord, TrustLevel } from '../types';

export function calculateTrustLevel(records: StageRecord[]): TrustLevel {
  const photographedStages = new Set(
    records
      .filter(
        (record) =>
          !record.skipped &&
          record.stage !== 'packing' &&
          record.mediaType === 'photo' &&
          record.localMediaId !== null,
      )
      .map((record) => record.stage),
  );
  const hasPackingPhoto = records.some(
    (record) =>
      record.stage === 'packing' &&
      !record.skipped &&
      record.mediaType === 'photo' &&
      record.localMediaId !== null,
  );

  return photographedStages.size >= 2 && hasPackingPhoto
    ? 'evidence_backed'
    : 'self_declared';
}
