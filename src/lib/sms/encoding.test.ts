import { describe, expect, it } from 'vitest';
import { estimateSms } from './encoding';

describe('estimateSms', () => {
  it('estimates GSM-7 messages', () => {
    expect(estimateSms('Reply 1 for yes')).toEqual({
      encoding: 'GSM-7',
      characterCount: 15,
      segmentCount: 1,
    });
  });

  it('uses UCS-2 for Northern language special characters', () => {
    expect(estimateSms('ɛ ɔ ŋ')).toEqual({
      encoding: 'UCS-2',
      characterCount: 5,
      segmentCount: 1,
    });
  });

  it('counts multipart GSM-7 segments using concatenated limits', () => {
    expect(estimateSms('a'.repeat(161))).toEqual({
      encoding: 'GSM-7',
      characterCount: 161,
      segmentCount: 2,
    });
  });
});
