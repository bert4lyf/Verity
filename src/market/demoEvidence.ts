const stages = [
  ['source', 'source'],
  ['drying', 'drying'],
  ['roasting', 'roasting'],
  ['kneading_boiling', 'kneading'],
  ['packing', 'packing'],
] as const;

const batches = {
  'TAM-0417': {
    days: [19, 20, 23, 23, 24],
    containers: 6,
    workspace: 'northern',
  },
  'WAU-0417': {
    days: [20, 21, 24, 25, 26],
    containers: 12,
    workspace: 'upperWest',
  },
  'NAL-0417': {
    days: [22, 23, 26, 27, 28],
    containers: 3,
    workspace: 'northEast',
  },
} as const;

export function getDemoEvidence(batchKey: string) {
  const sample = batches[batchKey as keyof typeof batches];
  if (!sample) return [];

  return stages.map(([stage, image], index) => ({
    stage,
    media_type: 'photo',
    captured_at: `2026-11-${sample.days[index]}T${10 + index}:00:00Z`,
    illustration: {
      key: image,
      workspace: sample.workspace,
      tile: index,
      containers: sample.containers,
    },
  }));
}
