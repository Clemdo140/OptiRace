import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { googleExchange, gcal } from '@/lib/providers/google';
import { checkState } from '@/lib/oauth';

export async function GET(req) {
  const u = new URL(req.url), back = (m) => NextResponse.redirect(`${process.env.APP_URL}/connexions?${m}`);
  const user = await currentUser();
  if (!user || !(await checkState('google', u.searchParams.get('state')))) return back('erreur=google_session');
  if (u.searchParams.get('error')) return back('erreur=google_refus');
  try {
    const t = await googleExchange(u.searchParams.get('code'));
    const list = await gcal(t.access_token, '/users/me/calendarList?maxResults=250');
    const cals = (list.items || []).map((c) => ({ id: c.primary ? 'primary' : c.id, name: c.summaryOverride || c.summary, primary: !!c.primary, tz: c.timeZone }));
    const primary = (list.items || []).find((c) => c.primary);
    const admin = supabaseAdmin();
    await admin.from('connections').upsert({ user_id: user.id, provider: 'google', external_id: primary?.id || null, access_token: t.access_token, refresh_token: t.refresh_token,
      expires_at: new Date(Date.now() + (t.expires_in || 3600) * 1000).toISOString(), meta: { email: primary?.id, calendars: cals }, status: 'ok', updated_at: new Date().toISOString() });
    if (!t.refresh_token) return back('erreur=google_sans_refresh');
    return back('ok=google');
  } catch (e) { return back('erreur=' + encodeURIComponent(e.message.slice(0, 120))); }
}
