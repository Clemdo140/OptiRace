// Connexion Strava (OAuth 2) — côté serveur uniquement.
const API = 'https://www.strava.com/api/v3';
const TYPES = { Run: 'R', TrailRun: 'R', VirtualRun: 'R', Ride: 'B', GravelRide: 'B', MountainBikeRide: 'B', EBikeRide: 'O', VirtualRide: 'V', WeightTraining: 'M', Workout: 'M', Crossfit: 'M', Pilates: 'M', Yoga: 'M' };

export function stravaAuthUrl(state) {
  const p = new URLSearchParams({
    client_id: process.env.STRAVA_CLIENT_ID, redirect_uri: `${process.env.APP_URL}/api/strava/callback`,
    response_type: 'code', approval_prompt: 'auto', scope: 'read,activity:read_all,profile:read_all', state,
  });
  return `https://www.strava.com/oauth/authorize?${p}`;
}

async function token(body) {
  const r = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_id: process.env.STRAVA_CLIENT_ID, client_secret: process.env.STRAVA_CLIENT_SECRET, ...body }),
  });
  if (!r.ok) throw new Error(`Strava token ${r.status}: ${await r.text()}`);
  return r.json();
}
export const stravaExchange = (code) => token({ code, grant_type: 'authorization_code' });
export const stravaRefresh = (refresh_token) => token({ refresh_token, grant_type: 'refresh_token' });

// Renvoie un jeton valide, en le rafraîchissant si besoin (et en l'enregistrant).
export async function stravaToken(admin, conn) {
  if (conn.expires_at && new Date(conn.expires_at).getTime() - Date.now() > 120e3) return conn.access_token;
  const t = await stravaRefresh(conn.refresh_token);
  await admin.from('connections').update({ access_token: t.access_token, refresh_token: t.refresh_token, expires_at: new Date(t.expires_at * 1000).toISOString(), updated_at: new Date().toISOString() })
    .eq('user_id', conn.user_id).eq('provider', 'strava');
  conn.access_token = t.access_token; conn.refresh_token = t.refresh_token; conn.expires_at = new Date(t.expires_at * 1000).toISOString();
  return t.access_token;
}

export async function stravaGet(tok, path) {
  const r = await fetch(API + path, { headers: { Authorization: `Bearer ${tok}` } });
  if (r.status === 429) throw Object.assign(new Error('Limite Strava atteinte, nouvel essai plus tard'), { code: 'rate_limited' });
  if (r.status === 401) throw Object.assign(new Error('Accès Strava refusé : reconnecte Strava'), { code: 'needs_reauth' });
  if (!r.ok) throw new Error(`Strava ${path} ${r.status}`);
  return r.json();
}

export function stravaRow(userId, a) {
  const t = TYPES[a.sport_type || a.type] || 'O';
  return {
    user_id: userId, source: 'strava', source_id: String(a.id), date: String(a.start_date_local).slice(0, 10), t, name: a.name || null,
    km: (a.distance || 0) / 1000, dp: a.total_elevation_gain || 0, mt: a.moving_time || 0, et: a.elapsed_time || 0,
    re: a.suffer_score || 0, avg_hr: a.average_heartrate || null, max_hr: a.max_heartrate || null, raw_type: a.sport_type || a.type, updated_at: new Date().toISOString(),
  };
}

// Meilleurs efforts d'une activité détaillée → { "5": [s, date], ... }
const BE = { '400m': '0.4', '1k': '1', '1 mile': '1.609', '5k': '5', '10k': '10', 'Half-Marathon': '21.0975', 'Marathon': '42.195' };
export function bestEfforts(detail) {
  const out = {};
  for (const e of detail.best_efforts || []) { const k = BE[e.name]; if (k) out[k] = e.elapsed_time; }
  return out;
}
