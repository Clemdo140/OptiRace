import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { stravaExchange } from '@/lib/providers/strava';
import { checkState } from '@/lib/oauth';
import { syncUser } from '@/lib/sync';

export async function GET(req) {
  const u = new URL(req.url), back = (m) => NextResponse.redirect(`${process.env.APP_URL}/connexions?${m}`);
  const user = await currentUser();
  if (!user || !(await checkState('strava', u.searchParams.get('state')))) return back('erreur=strava_session');
  if (u.searchParams.get('error')) return back('erreur=strava_refus');
  try {
    const t = await stravaExchange(u.searchParams.get('code'));
    const admin = supabaseAdmin();
    // Un compte Strava ne peut être relié qu'à un seul utilisateur de l'app
    const { data: other } = await admin.from('connections').select('user_id').eq('provider', 'strava').eq('external_id', String(t.athlete.id)).neq('user_id', user.id).maybeSingle();
    if (other) return back('erreur=strava_deja_relie');
    await admin.from('connections').upsert({ user_id: user.id, provider: 'strava', external_id: String(t.athlete.id), access_token: t.access_token, refresh_token: t.refresh_token,
      expires_at: new Date(t.expires_at * 1000).toISOString(), meta: { name: [t.athlete.firstname, t.athlete.lastname].filter(Boolean).join(' '), city: t.athlete.city || '' }, status: 'ok', last_sync: null, updated_at: new Date().toISOString() });
    await syncUser(user.id, { full: true, only: ['strava'] });
    return back('ok=strava');
  } catch (e) { return back('erreur=' + encodeURIComponent(e.message.slice(0, 120))); }
}
