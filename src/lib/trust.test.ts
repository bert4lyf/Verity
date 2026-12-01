import { describe, expect, it } from 'vitest';
import { calculateTrustLevel } from './trust';
import type { StageRecord, StageName } from '../types';

function photo(stage: StageName): StageRecord {
  return {
    id: stage,
    batchId: 'batch-one',
    stage,
    mediaType: 'photo',
    localMediaId: `media-${stage}`,
    sha256: 'hash',
    capturedAt: new Date().toISOString(),
    lat: null,
    lng: null,
    note: '',
    data: {},
    skipped: false,
  };
}

describe('trust level', () => {
  it('stays self-declared below three photo-backed stages', () => {
    expect(calculateTrustLevel([photo('source'), photo('packing')])).toBe(
      'self_declared',
    );
  });

  it('requires a packing photo at the evidence-backed boundary', () => {
    expect(
      calculateTrustLevel([
        photo('source'),
        photo('drying'),
        photo('roasting'),
      ]),
    ).toBe('self_declared');
    expect(
      calculateTrustLevel([photo('source'), photo('drying'), photo('packing')]),
    ).toBe('evidence_backed');
  });
});
