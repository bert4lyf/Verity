import { createClient } from '@supabase/supabase-js';

export function createSupabaseClient() {
  const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY } = import.meta.env;

  if (!VITE_SUPABASE_URL || !VITE_SUPABASE_ANON_KEY) {
    throw new Error(
      'Supabase configuration is missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
    );
  }

  return createClient(VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY);
}
