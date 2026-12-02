export interface SyncProvider {
  syncBatch(batchId: string): Promise<void>;
}

function simulatedDelayMs(): number {
  const configured = Number(import.meta.env.VITE_SIMULATED_SYNC_DELAY_MS);
  return Number.isFinite(configured) && configured >= 0 ? configured : 1_500;
}

export class SimulatedSyncProvider implements SyncProvider {
  constructor(private readonly delayMs = simulatedDelayMs()) {}

  async syncBatch(batchId: string): Promise<void> {
    void batchId;
    // PROTOTYPE ONLY, performs no upload.
    await new Promise<void>((resolve) => setTimeout(resolve, this.delayMs));
  }
}

export class SupabaseSyncProvider implements SyncProvider {
  async syncBatch(batchId: string): Promise<void> {
    void batchId;
    throw new Error('not implemented yet');
  }
}

export function createSyncProvider(): SyncProvider {
  const mode = import.meta.env.VITE_SYNC_MODE ?? 'simulated';
  if (mode === 'simulated') {
    return new SimulatedSyncProvider();
  }
  if (mode === 'supabase') {
    return new SupabaseSyncProvider();
  }
  throw new Error(`Unsupported sync mode: ${mode}`);
}
