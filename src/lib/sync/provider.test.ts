import { describe, expect, it, vi } from 'vitest';
import { SimulatedSyncProvider, SupabaseSyncProvider } from './provider';

describe('sync providers', () => {
  it('simulates a delay without issuing network requests', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const provider = new SimulatedSyncProvider(0);

    await expect(provider.syncBatch('local-batch')).resolves.toBeUndefined();
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
  });

  it('keeps the future Supabase provider explicitly unimplemented', async () => {
    await expect(
      new SupabaseSyncProvider().syncBatch('local-batch'),
    ).rejects.toThrow('not implemented yet');
  });
});
