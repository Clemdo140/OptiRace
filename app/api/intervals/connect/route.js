import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { icuCheck } from '@/lib/providers/intervals';
import { syncUser } from '@/lib/sync';

export async function POST(req) {
  const user = await currentUser(); if (!user) return NextResponse.json({ error: 'non connecté' }, { status: 401 });
  const { athleteId, apiKey } = await req.json().catch(() => ({}));
  if (!athleteId || !apiKey || String(apiKey).length > 200) return NextResponse.json({ error: 'Identifiant et clé requis.' }, { status: 400 });
  try {
    const a = await icuCheck(String(athleteId).trim(), String(apiKey).trim());
    await supabaseAdmin().from('connections').upsert({ user_id: user.id, provider: 'intervals', external_id: a.id, access_token: String(apiKey).trim(), meta: { name: a.name }, status: 'ok', last_sync: null, updated_at: new Date().toISOString() });
    const res = await syncUser(user.id, { full: true, only: ['intervals'] });
    return NextResponse.json({ ok: true, name: a.name, res });
  } catch (e) { return NextResponse.json({ error: e.code === 'needs_reauth' ? 'Identifiant ou clé intervals.icu refusés.' : e.message }, { status: 400 }); }
}
