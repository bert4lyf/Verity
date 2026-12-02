import { computeCheck } from '../lib/code';
import { db } from '../lib/db';
import { createSupabaseClient } from '../lib/supabase';
import type { Grade, StageName, TrustLevel } from '../types';
import { getDemoEvidence } from './demoEvidence';

export interface PublicBatch {
  code: string;
  region: string;
  grade: Grade;
  weight_kg: number;
  trust_level: TrustLevel;
  stage_records: {
    stage: StageName;
    media_type: string;
    captured_at: string;
    illustration?: ReturnType<typeof getDemoEvidence>[number]['illustration'];
  }[];
  document_types: string[];
}

export const gradeLabels = {
  A: 'wizard:gradeA',
  B: 'wizard:gradeB',
  C: 'wizard:gradeC',
  unsure: 'wizard:gradeUnsure',
} as const;

export const demoMode =
  !import.meta.env.VITE_SUPABASE_URL && !import.meta.env.VITE_SUPABASE_ANON_KEY;

function demoBatches(): PublicBatch[] {
  const samples = [
    ['TAM', '0417', 'Northern', 'A', 120],
    ['BOL', '0417', 'Upper East', 'B', 85],
    ['WAU', '0417', 'Upper West', 'A', 240],
    ['DAM', '0417', 'Savannah', 'C', 60],
    ['NAL', '0417', 'North East', 'unsure', 45],
    ['TAM', '0418', 'Northern', 'B', 180],
  ] as const;

  return samples.map(([prefix, sequence, region, grade, weight], index) => {
    const evidence = getDemoEvidence(`${prefix}-${sequence}`);
    return {
      code: `${prefix}-${sequence}-${computeCheck(prefix, sequence)}`,
      region,
      grade,
      weight_kg: weight,
      trust_level: evidence.length ? 'evidence_backed' : 'self_declared',
      stage_records: evidence,
      document_types: index === 0 ? ['demo_lab_report'] : [],
    };
  });
}

const fields =
  'code, region, grade, weight_kg, trust_level, stage_records, document_types';

async function localPackedBatches(): Promise<PublicBatch[]> {
  const batches = await db.batches
    .where('status')
    .equals('packed')
    .toArray();
  if (!batches.length) return [];

  const packed: PublicBatch[] = [];
  for (const batch of batches) {
    const records = await db.stageRecords
      .where('batchId')
      .equals(batch.id)
      .toArray();
    packed.push({
      code: batch.code,
      region: batch.region,
      grade: batch.grade,
      weight_kg: batch.netWeightKg,
      trust_level: batch.trustLevel,
      stage_records: records.map((record) => ({
        stage: record.stage,
        media_type: record.mediaType,
        captured_at: record.capturedAt,
      })),
      document_types: [],
    });
  }
  return packed;
}

export async function loadBatches(): Promise<PublicBatch[]> {
  if (demoMode) {
    return [...(await localPackedBatches()), ...demoBatches()];
  }

  const client = createSupabaseClient();
  const batches: PublicBatch[] = await localPackedBatches();
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await client
      .from('public_batches')
      .select(fields)
      .order('code')
      .range(offset, offset + size - 1)
      .returns<PublicBatch[]>();
    if (error) throw error;
    for (const batch of data) {
      if (!batches.some((existing) => existing.code === batch.code)) {
        batches.push(batch);
      }
    }
    if (data.length < size) return batches;
  }
}

export async function loadPassport(code: string): Promise<PublicBatch | null> {
  if (demoMode) {
    const [local, samples] = await Promise.all([
      localPackedBatches(),
      Promise.resolve(demoBatches()),
    ]);
    return (
      [...local, ...samples].find((batch) => batch.code === code) ?? null
    );
  }

  const local = await localPackedBatches();
  const localMatch = local.find((batch) => batch.code === code);
  if (localMatch) return localMatch;

  const { data, error } = await createSupabaseClient()
    .from('public_batches')
    .select(fields)
    .eq('code', code)
    .maybeSingle<PublicBatch>();
  if (error) throw error;
  return data;
}
