// Données fictives pour le mode démo (NEXT_PUBLIC_DEMO=1) : aucune donnée réelle.
import { iso, add } from './engine.js';
export function demoData() {
  const t = new Date(), acts = [];
  for (let i = 1; i < 120; i++) {
    const d = iso(add(t, -i)), w = i % 7;
    if (w === 1) acts.push({ source: 'intervals', source_id: 'r' + i, date: d, t: 'R', name: 'Footing', km: 8 + (i % 3), dp: 60, mt: 2900 + (i % 3) * 330, et: 3000, re: 35, avg_hr: 148, max_hr: 168 });
    if (w === 3) acts.push({ source: 'intervals', source_id: 'q' + i, date: d, t: 'R', name: 'Fractionné', km: 9, dp: 40, mt: 2700, et: 3100, re: 70 });
    if (w === 5) acts.push({ source: 'intervals', source_id: 'l' + i, date: d, t: 'R', name: 'Sortie longue', km: 14 + (i % 4), dp: 150, mt: 5200 + (i % 4) * 340, et: 5400, re: 80, avg_hr: 150, max_hr: 172, best_efforts: i < 40 ? { 5: 1390, 10: 2860 } : null });
    if (w === 6) acts.push({ source: 'strava', source_id: 'b' + i, date: d, t: 'B', name: 'Vélo', km: 60, dp: 600, mt: 8400, et: 9000, re: 90 });
    if (w === 2) acts.push({ source: 'strava', source_id: 'm' + i, date: d, t: 'M', name: 'Renfo', km: 0, dp: 0, mt: 1800, et: 1800, re: 10 });
  }
  const well = [...Array(30)].map((_, i) => ({ date: iso(add(t, -i)), hrv: 58 - (i === 0 ? 12 : 0) + (i % 4), resting_hr: 48, sleep_secs: 26000 + (i % 5) * 900, vo2max: 51, weight: 65 }));
  return {
    prof: { name: 'Démo', settings: {} },
    comps: [
      { id: 'c1', name: 'Semi de Paris', sport: 'course', date: iso(add(t, 70)), km: 21.1, dp: 80, prio: 'B', th: 1, tm: 38, ts: 0, jauge: 75, out: 'auto', created: iso(add(t, -20)) },
      { id: 'c2', name: 'Marathon de Bangkok', sport: 'course', date: iso(add(t, 98)), km: 42.195, dp: 50, prio: 'A', th: 3, tm: 30, ts: 0, jauge: 60, out: 'auto', created: iso(add(t, -20)) },
      { id: 'c3', name: '10 km de Clamart', sport: 'course', date: iso(add(t, -40)), km: 10, dp: 50, prio: 'C', th: 0, tm: 48, ts: 0, jauge: 70, out: 'ok', created: iso(add(t, -60)) },
    ],
    weeks: [], acts, well,
    ath: { ftp: 230, kg: 65, hr_zones: [{ min: 0, max: 130 }, { min: 131, max: 160 }, { min: 161, max: 176 }, { min: 177, max: 192 }, { min: 193, max: -1 }], power_zones: null },
    conns: [{ provider: 'intervals', status: 'ok', last_sync: new Date().toISOString(), meta: { name: 'Démo' }, external_id: 'i000' }],
  };
}
