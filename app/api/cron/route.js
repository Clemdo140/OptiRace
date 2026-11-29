import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { syncUser } from '@/lib/sync';
export const maxDuration = 300;
// Appelée chaque heure par Vercel (vercel.json) : met à jour tous les utilisateurs.
export async function GET(req) {
  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return NextResponse.json({ error: 'refusé' }, { status: 401 });
  const { data } = await supabaseAdmin().from('connections').select('user_id');
  const users = [...new Set((data || []).map((r) => r.user_id))], out = {};
  for (const u of users) out[u] = await syncUser(u).catch((e) => ({ error: e.message }));
  return NextResponse.json({ users: users.length });
}
