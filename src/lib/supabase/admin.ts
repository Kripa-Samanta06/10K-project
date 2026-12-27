import { createClient } from '@supabase/supabase-js';
import { getSupabaseAdminStatus } from '../env';

// SERVER-ONLY service role client. Never import this into client components.
export function createSupabaseAdminClient() {
  if (!getSupabaseAdminStatus().configured) {
    return null;
  }
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
    process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    }
  );
}
