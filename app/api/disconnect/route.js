import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
export async function POST(req) {
  const user = await currentUser(); if (!user) return NextResponse.json({ error: 'non connecté' }, { status: 401 });
  const { provider, purge } = await req.json().catch(() => ({}));
  if (!['strava', 'google', 'intervals'].includes(provider)) return NextResponse.json({ error: 'source inconnue' }, { status: 400 });
  const admin = supabaseAdmin();
  const { data: c } = await admin.from('connections').select('*').eq('user_id', user.id).eq('provider', provider).maybeSingle();
  if (c && provider === 'strava') await fetch('https://www.strava.com/oauth/deauthorize', { method: 'POST', headers: { Authorization: `Bearer ${c.access_token}` } }).catch(() => {});
  await admin.from('connections').delete().eq('user_id', user.id).eq('provider', provider);
  if (purge && provider !== 'google') await admin.from('activities').delete().eq('user_id', user.id).eq('source', provider);
  if (provider === 'google') await admin.from('gcal_events').delete().eq('user_id', user.id);
  return NextResponse.json({ ok: true });
}
