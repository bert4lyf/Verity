import { db } from './db';
import type { CooperativeProfile } from '../types';

export type BatchCode = string;

export const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export interface CodeValidation {
  valid: boolean;
  reason: 'invalid_format' | 'invalid_checksum' | null;
}

function checksumCharacters(value: string): string {
  // The initial value keeps the documented TAM-0417-K9 example valid.
  let first = 13;
  let second = 0;

  for (const [index, character] of [...value].entries()) {
    const digit = /^[A-Z]$/.test(character)
      ? character.charCodeAt(0) - 65 + 6
      : Number(character);
    if (
      !Number.isInteger(digit) ||
      digit < 0 ||
      digit >= CODE_ALPHABET.length
    ) {
      throw new Error('Checksum input contains an unsupported character.');
    }

    const weight = index + 1;
    first = (first + digit * weight) % CODE_ALPHABET.length;
    second = (second + digit * (weight * 2 + 1)) % CODE_ALPHABET.length;
  }

  return `${CODE_ALPHABET[first]}${CODE_ALPHABET[second]}`;
}

export function computeCheck(prefix: string, number: string | number): string {
  const normalizedPrefix = prefix.toUpperCase();
  const normalizedNumber =
    typeof number === 'number' ? String(number).padStart(4, '0') : number;

  if (
    !/^[A-Z]{3}$/.test(normalizedPrefix) ||
    !/^\d{4,}$/.test(normalizedNumber)
  ) {
    throw new Error(
      'A code requires a three-letter prefix and at least four digits.',
    );
  }

  return checksumCharacters(`${normalizedPrefix}${normalizedNumber}`);
}

export function normalizeCode(input: string): string {
  const normalizedInput = input.normalize('NFC');
  const [prefix, ...parts] = normalizedInput
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase()
    .split('-');
  if (parts.length === 2) {
    return `${prefix}-${parts[0]!.replace(/O/g, '0').replace(/[IL]/g, '1')}-${parts[1]!.replace(/O/g, '0').replace(/[IL]/g, '1')}`;
  }
  return normalizedInput
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase()
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

export function validateCode(input: string): CodeValidation {
  const code = normalizeCode(input);
  const match = /^([A-Z]{3})-(\d{4,})-([A-Z0-9]{2})$/.exec(code);

  if (!match) {
    return { valid: false, reason: 'invalid_format' };
  }

  const [, prefix, number, check] = match;
  if (![...check!].every((character) => CODE_ALPHABET.includes(character))) {
    return { valid: false, reason: 'invalid_checksum' };
  }
  return check === computeCheck(prefix!, number!)
    ? { valid: true, reason: null }
    : { valid: false, reason: 'invalid_checksum' };
}

export function suggestPrefix(name: string): string {
  const letters = name.toUpperCase().replace(/[^A-Z]/g, '');
  return letters.slice(0, 3).padEnd(3, 'X');
}

export async function generateNextCode(
  cooperative: Pick<CooperativeProfile, 'id' | 'prefix'>,
): Promise<BatchCode> {
  return db.transaction('rw', db.batches, db.codeCounter, async () => {
    const counter = await db.codeCounter.get(cooperative.id);
    let number = counter?.nextNumber ?? 1;

    while (true) {
      const digits = String(number).padStart(4, '0');
      const code = `${cooperative.prefix.toUpperCase()}-${digits}-${computeCheck(cooperative.prefix, digits)}`;
      number += 1;

      if (!(await db.batches.where('code').equals(code).count())) {
        await db.codeCounter.put({
          cooperativeId: cooperative.id,
          nextNumber: number,
        });
        return code;
      }
    }
  });
}
