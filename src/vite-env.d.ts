/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SHOW_DRAFT_LANGUAGES?: string;
  readonly VITE_SYNC_MODE?: 'simulated' | 'supabase';
  readonly VITE_SIMULATED_SYNC_DELAY_MS?: string;
}
