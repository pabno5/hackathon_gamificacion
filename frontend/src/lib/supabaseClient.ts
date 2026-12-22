import { createClient } from '@supabase/supabase-js';

// Solo para Realtime (dashboard). La autenticación es con Keycloak (service/user.service.js).
// Sin variables queda en null: la app funciona y el dashboard no se actualiza en vivo.
const url = import.meta.env.VITE_SUPABASE_URL as string;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!url || !anon) {
  console.warn('VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY no definidos: dashboard sin tiempo real');
}

export const supabase = url && anon
  ? createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
  : null;
