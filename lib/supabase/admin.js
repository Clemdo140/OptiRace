import { createClient } from '@supabase/supabase-js';

// Client serveur avec la clé service : réservé aux routes API (jetons, synchro).
// Ne jamais l'importer dans un composant client.
let admin;
export function supabaseAdmin() {
  if (!admin) admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  return admin;
}
