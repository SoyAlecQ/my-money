import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const supabaseConfigurado = Boolean(
  url && anonKey && /^https?:\/\//.test(url) && !url.includes('TU-PROYECTO') && !anonKey.includes('tu-anon-key'),
);

/**
 * Cliente único de Supabase. La sesión se guarda en localStorage y se refresca sola,
 * así la app queda "logueada" en el celular y en el escritorio.
 */
export const supabase: SupabaseClient | null = supabaseConfigurado
  ? createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'mym-auth',
      },
    })
  : null;

export function db(): SupabaseClient {
  if (!supabase) throw new Error('Supabase no está configurado (revisa tu archivo .env).');
  return supabase;
}
