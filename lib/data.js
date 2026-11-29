// Mise en forme des données pour le moteur (navigateur et serveur).
import { famOf, dt, iso, add, D } from './engine.js';

export const RUN_DIST = [['0.4', '400 m'], ['1', '1 km'], ['1.609', 'Mile'], ['5', '5 km'], ['10', '10 km'], ['21.0975', 'Semi'], ['42.195', 'Marathon']];

// Activités de la base → format du moteur, en ne comptant qu'une fois une séance venue de Strava et d'intervals.icu.
export function toActs(rows) {
  const byDay = {};
  for (const r of rows) (byDay[r.date] ||= []).push(r);
  const out = [];
  for (const list of Object.values(byDay)) {
    const kept = [];
    for (const r of list.sort((a, b) => (a.source === 'strava' ? -1 : 1) - (b.source === 'strava' ? -1 : 1))) {
      const dup = kept.find((k) => famOf(k.t) === famOf(r.t) && (r.km > 0 ? Math.abs(k.km - r.km) <= Math.max(0.3, r.km * 0.04) : Math.abs(k.mt - r.mt) <= Math.max(120, r.mt * 0.05)));
      if (dup) { if (!dup.re && r.re) dup.re = r.re; if (!dup.avg_hr && r.avg_hr) { dup.avg_hr = r.avg_hr; dup.max_hr = r.max_hr; } continue; }
      kept.push({ ...r });
    }
    for (const r of kept) out.push({ d: String(r.date).slice(0, 10), t: r.t, f: famOf(r.t), km: +r.km || 0, dp: +r.dp || 0, mt: +r.mt || 0, et: +r.et || 0, re: +r.re || 0, hr: +r.avg_hr || 0, hrx: +r.max_hr || 0, be: r.best_efforts || null, src: r.source, name: r.name, id: r.source_id });
  }
  return out.sort((a, b) => (a.d < b.d ? -1 : 1));
}

// Records course : meilleurs efforts Strava, sinon activités entières proches d'une distance de référence.
export function runRecords(acts, { year = null, sinceDays = null, today }) {
  const cut = sinceDays ? iso(add(dt(today), -sinceDays)) : null, best = {};
  const put = (k, t, d) => { if (t > 0 && (!best[k] || t < best[k][0])) best[k] = [t, d]; };
  for (const a of acts) {
    if (a.t !== 'R') continue;
    if (year && !a.d.startsWith(String(year))) continue;
    if (cut && a.d < cut) continue;
    if (a.be) for (const [k, t] of Object.entries(a.be)) put(k, t, a.d);
    for (const [k] of RUN_DIST) if (+k >= 5 && Math.abs(a.km - +k) / +k <= 0.03) put(k, a.et || a.mt, a.d);
  }
  return best;
}

// VO2max par la réserve cardiaque : sur les sorties récentes, la vitesse donne l'oxygène consommé (équation de l'ACSM)
// et la fréquence cardiaque la part du maximum utilisée. On garde la médiane.
export function hrFit(acts, { hrmaxZ = 0, rest = null, today }) {
  const cut = iso(add(dt(today), -56)), runs = acts.filter((a) => a.t === 'R' && a.hr && a.d >= cut && a.km >= 3 && a.mt >= 900 && a.dp / a.km <= 15);
  const hrmax = Math.max(hrmaxZ || 0, ...runs.map((a) => a.hrx || 0), ...acts.filter((a) => a.d >= iso(add(dt(today), -365))).map((a) => a.hrx || 0));
  if (runs.length < 3 || hrmax < 150) return null;
  const r0 = rest || 50, est = [];
  for (const a of runs) {
    const v = (a.km * 1000) / (a.mt / 60), g = a.dp / (a.km * 1000) / 2, vo2 = 3.5 + 0.2 * v + 0.9 * v * g, f = (a.hr - r0) / (hrmax - r0);
    if (f >= 0.45 && f <= 0.92) est.push(3.5 + (vo2 - 3.5) / f);
  }
  if (est.length < 3) return null;
  est.sort((a, b) => a - b); const vo2 = est[Math.floor(est.length / 2)];
  return { vo2, vma: vo2 / 3.5, n: est.length, hrmax: Math.round(hrmax), rest: Math.round(r0), restAssumed: !rest };
}

export function buildAthlete(athRow, acts, wellness, today) {
  const w = [...(wellness || [])].sort((a, b) => (a.date < b.date ? 1 : -1));
  const last = (k) => { const r = w.find((x) => x[k] != null); return r ? { v: r[k], date: r.date } : null; };
  const out = {
    ftp: athRow?.ftp || null, kg: athRow?.kg || last('weight')?.v || null, zones: null,
    hz: athRow?.hr_zones || null, pz: athRow?.power_zones || null,
    pr: runRecords(acts, { today }), prRecent: runRecords(acts, { today, sinceDays: 183 }),
    vo2Garmin: last('vo2max'), hrv: last('hrv'), rhr: last('resting_hr'), sleep: last('sleep_secs'),
  };
  const z = athRow?.hr_zones, hrmaxZ = Array.isArray(z) && z[4]?.min ? Math.round(z[4].min / 0.97) : 0;
  const rhr7 = w.filter((x) => x.resting_hr != null).slice(0, 7), rest = rhr7.length ? rhr7.reduce((s, x) => s + x.resting_hr, 0) / rhr7.length : null;
  out.fit = hrFit(acts, { hrmaxZ, rest, today });
  return out;
}

// VFC du jour comparée à la moyenne des 7 nuits précédentes.
export function hrvStatus(wellness, today) {
  const w = (wellness || []).filter((x) => x.hrv != null).sort((a, b) => (a.date < b.date ? 1 : -1));
  if (w.length < 5) return null;
  const cur = w[0], base = w.slice(1, 8), m = base.reduce((s, x) => s + x.hrv, 0) / base.length;
  const fresh = (dt(today) - dt(cur.date)) / D <= 1;
  return { hrv: cur.hrv, date: cur.date, base: m, delta: (cur.hrv - m) / m, low: fresh && cur.hrv < m * 0.85 };
}
