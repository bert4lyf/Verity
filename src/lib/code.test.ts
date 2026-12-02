import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import {
  computeCheck,
  generateNextCode,
  normalizeCode,
  validateCode,
} from './code';

describe('Batch Code', () => {
  beforeEach(async () => {
    await db.transaction('rw', db.batches, db.codeCounter, async () => {
      await db.batches.clear();
      await db.codeCounter.clear();
    });
  });

  it('computes a stable weighted checksum', () => {
    expect(computeCheck('TAM', '0417')).toBe('K9');
    expect(validateCode('TAM-0417-69')).toEqual({
      valid: false,
      reason: 'invalid_checksum',
    });
    expect(validateCode('TAM-0417-K9')).toEqual({
      valid: true,
      reason: null,
    });
  });

  it('accepts the GNX code whose computed check characters are XX', () => {
    expect(computeCheck('GNX', '0001')).toBe('XX');
    expect(validateCode('GNX-0001-XX')).toEqual({
      valid: true,
      reason: null,
    });
  });

  it('rejects a one-character substitution and adjacent transposition', () => {
    expect(validateCode('TAM-0418-K9').valid).toBe(false);
    expect(validateCode('TAN-0417-K9').valid).toBe(false);
    expect(validateCode('TAM-0417-K8').valid).toBe(false);
    expect(validateCode('TAM-0471-K9').valid).toBe(false);
  });

  it('detects substitutions beyond the first 32 weighted positions', () => {
    const digits = '0'.repeat(28) + '1';
    const check = computeCheck('TAM', digits);
    expect(validateCode(`TAM-${digits}- ${check}`).valid).toBe(true);
    expect(validateCode(`TAM-${'0'.repeat(29) + '2'}-${check}`).valid).toBe(
      false,
    );
  });

  it('normalizes ambiguous characters outside the prefix', () => {
    expect(normalizeCode(' tam - O417 - K9 ')).toBe('TAM-0417-K9');
    expect(validateCode('TAM-O417-K9').valid).toBe(true);
    expect(validateCode('TAM-0417-IJ').valid).toBe(false);
  });

  it('increments its local counter and never repeats a reserved code', async () => {
    const cooperative = { id: 'coop-one', prefix: 'TAM' };
    const first = await generateNextCode(cooperative);
    await db.batches.add({
      id: 'batch-one',
      code: first,
      cooperativeId: cooperative.id,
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
    const second = await generateNextCode(cooperative);
    expect(first).toBe('TAM-0001-FP');
    expect(second).toBe('TAM-0002-P5');
    expect(second).not.toBe(first);
  });
});
