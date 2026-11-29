// Google Agenda (OAuth 2) — lecture des créneaux occupés et écriture des séances.
const CAL = 'https://www.googleapis.com/calendar/v3';
export const GOOGLE_SCOPES = 'https://www.googleapis.com/auth/calendar.events https://www.googleapis.com/auth/calendar.readonly';

export function googleAuthUrl(state) {
  const p = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: `${process.env.APP_URL}/api/google/callback`, response_type: 'code',
    scope: GOOGLE_SCOPES, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true', state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

async function token(params) {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, ...params }),
  });
  if (!r.ok) throw Object.assign(new Error(`Google token ${r.status}`), { code: r.status === 400 ? 'needs_reauth' : 'error' });
  return r.json();
}
export const googleExchange = (code) => token({ code, grant_type: 'authorization_code', redirect_uri: `${process.env.APP_URL}/api/google/callback` });

export async function googleToken(admin, conn) {
  if (conn.expires_at && new Date(conn.expires_at).getTime() - Date.now() > 120e3) return conn.access_token;
  const t = await token({ refresh_token: conn.refresh_token, grant_type: 'refresh_token' });
  const exp = new Date(Date.now() + (t.expires_in || 3600) * 1000).toISOString();
  await admin.from('connections').update({ access_token: t.access_token, expires_at: exp, updated_at: new Date().toISOString() }).eq('user_id', conn.user_id).eq('provider', 'google');
  conn.access_token = t.access_token; conn.expires_at = exp;
  return t.access_token;
}

export async function gcal(tok, path, { method = 'GET', body } = {}) {
  const r = await fetch(CAL + path, { method, headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 401) throw Object.assign(new Error('Accès Google refusé : reconnecte Google Agenda'), { code: 'needs_reauth' });
  if (method === 'DELETE' && (r.status === 404 || r.status === 410)) return null;
  if (!r.ok) throw Object.assign(new Error(`Google ${method} ${path} ${r.status}`), { status: r.status });
  return r.status === 204 ? null : r.json();
}
