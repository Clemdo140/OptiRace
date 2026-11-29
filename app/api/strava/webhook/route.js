import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { stravaToken, stravaGet, stravaRow } from '@/lib/providers/strava';
import { syncUser } from '@/lib/sync';

// Validation de l'abonnement webhook (voir README)
export async function GET(req) {
  const p = new URL(req.url).searchParams;
  if (p.get('hub.mode') === 'subscribe' && p.get('hub.verify_token') === process.env.STRAVA_VERIFY_TOKEN) return NextResponse.json({ 'hub.challenge': p.get('hub.challenge') });
  return NextResponse.json({ error: 'refusé' }, { status: 403 });
}

// Strava prévient ici à chaque activité créée, modifiée ou supprimée.
export async function POST(req) {
  const ev = await req.json().catch(() => null);
  if (!ev) return NextResponse.json({ ok: true });
  const admin = supabaseAdmin();
  // L'athlète a retiré l'accès depuis Strava : on oublie ses jetons.
  if (ev.object_type === 'athlete' && ev.updates?.authorized === 'false') { await admin.from('connections').delete().eq('provider', 'strava').eq('external_id', String(ev.owner_id)); return NextResponse.json({ ok: true }); }
  if (ev.object_type !== 'activity') return NextResponse.json({ ok: true });
  const { data: conn } = await admin.from('connections').select('*').eq('provider', 'strava').eq('external_id', String(ev.owner_id)).maybeSingle();
  if (!conn) return NextResponse.json({ ok: true });
  try {
    if (ev.aspect_type === 'delete') await admin.from('activities').delete().eq('user_id', conn.user_id).eq('source', 'strava').eq('source_id', String(ev.object_id));
    else { const tok = await stravaToken(admin, conn); const a = await stravaGet(tok, `/activities/${ev.object_id}`); await admin.from('activities').upsert(stravaRow(conn.user_id, a), { onConflict: 'user_id,source,source_id' }); }
    await syncUser(conn.user_id, { only: ['google'] });
  } catch {}
  return NextResponse.json({ ok: true });
}
