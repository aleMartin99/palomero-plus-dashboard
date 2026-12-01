import { createClient } from '@supabase/supabase-js';
import { isRecoveryHash } from './recovery';

export { isRecoveryHash };

/**
 * Captured before the client is created: its init can strip the URL hash and emit
 * PASSWORD_RECOVERY before AuthProvider attaches its listener.
 */
export const openedFromRecoveryLink =
  typeof window !== 'undefined' && isRecoveryHash(window.location.hash);

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  SUPABASE_URL &&
    SUPABASE_ANON_KEY &&
    SUPABASE_URL.startsWith('http') &&
    SUPABASE_ANON_KEY.length > 5,
);

/**
 * Browser-side Supabase client. Holds only the public anon key. Admins and viewers read
 * everything through the admin-dashboard-api Edge Function; merchants read/write their own
 * marketplace rows directly under RLS with this client's session. detectSessionInUrl lets
 * the "Crear o restablecer contraseña" email link open a recovery session.
 */
export const supabase = createClient(
  isSupabaseConfigured ? SUPABASE_URL! : 'https://placeholder.supabase.co',
  isSupabaseConfigured ? SUPABASE_ANON_KEY! : 'placeholder-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);

/** Current access token, refreshed by supabase-js when it's close to expiring. */
export async function getAccessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
