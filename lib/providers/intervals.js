// intervals.icu (clé d'API personnelle) : activités de la montre Garmin + suivi (VFC, sommeil, VO2max…).
const API = 'https://intervals.icu/api/v1';
const TYPES = { Run: 'R', TrailRun: 'R', VirtualRun: 'R', Ride: 'B', GravelRide: 'B', MountainBikeRide: 'B', VirtualRide: 'V', WeightTraining: 'M', Workout: 'M' };

const auth = (key) => 'Basic ' + Buffer.from(`API_KEY:${key}`).toString('base64');

export async function icuGet(conn, path) {
  const r = await fetch(API + path, { headers: { Authorization: auth(conn.access_token), Accept: 'application/json' } });
  if (r.status === 401 || r.status === 403) throw Object.assign(new Error('Clé intervals.icu refusée'), { code: 'needs_reauth' });
  if (!r.ok) throw new Error(`intervals.icu ${path} ${r.status}`);
  return r.json();
}

export async function icuCheck(athleteId, key) {
  const a = await icuGet({ access_token: key }, `/athlete/${encodeURIComponent(athleteId)}`);
  return { id: String(a.id || athleteId), name: a.name || [a.firstname, a.lastname].filter(Boolean).join(' ') };
}

export function icuActivityRow(userId, a) {
  // Les activités importées depuis Strava ne sont pas servies par l'API d'intervals.icu : on les ignore.
  if (!a || a.source === 'STRAVA' || (!a.distance && !a.moving_time)) return null;
  const t = TYPES[a.type] || 'O';
  return {
    user_id: userId, source: 'intervals', source_id: String(a.id), date: String(a.start_date_local).slice(0, 10), t, name: a.name || null,
    km: (a.distance || 0) / 1000, dp: a.total_elevation_gain || 0, mt: a.moving_time || 0, et: a.elapsed_time || a.moving_time || 0,
    re: a.icu_training_load || 0, avg_hr: a.average_heartrate || null, max_hr: a.max_heartrate || null, raw_type: a.type, updated_at: new Date().toISOString(),
  };
}

export function icuWellnessRow(userId, w) {
  return {
    user_id: userId, date: w.id, hrv: w.hrv ?? null, resting_hr: w.restingHR ?? null, sleep_secs: w.sleepSecs ?? null,
    sleep_score: w.sleepScore ?? null, vo2max: w.vo2max ?? null, weight: w.weight ?? null, ctl: w.ctl ?? null, atl: w.atl ?? null, source: 'intervals',
  };
}
