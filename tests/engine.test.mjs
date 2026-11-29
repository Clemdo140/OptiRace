import test from 'node:test';
import assert from 'node:assert/strict';
import { createEngine, iso, add, dt, monOf, vdot, strip } from '../lib/engine.js';
import { toActs, runRecords, hrvStatus } from '../lib/data.js';
import { icuActivityRow } from '../lib/providers/intervals.js';
import { stravaRow, bestEfforts } from '../lib/providers/strava.js';

const today = '2026-11-30';
const mkActs = () => { const a = []; for (let i = 1; i < 60; i += 2) { const d = iso(add(dt(today), -i)); a.push({ d, t: i % 4 === 1 ? 'R' : 'B', f: i % 4 === 1 ? 'course' : 'velo', km: i % 4 === 1 ? 8 : 60, dp: 50, mt: i % 4 === 1 ? 2700 : 9000, et: 2800, re: 40 }); } return a; };
const semi = { id: 's', name: 'Semi', sport: 'course', date: '2027-02-14', km: 21.1, dp: 0, th: 1, tm: 40, ts: 0, jauge: 70, prio: 'B', created: '2026-11-20' };
const mara = { id: 'm', name: 'Marathon', sport: 'course', date: '2027-03-14', km: 42.195, dp: 0, th: 3, tm: 30, ts: 0, jauge: 60, prio: 'A', created: '2026-11-20' };
const eng = (x = {}) => createEngine({ acts: mkActs(), comps: [semi, mara], today, tz: 'Europe/Paris', ath: { pr: {}, prRecent: {} }, ...x });
const mon = iso(monOf(dt(today)));

test('le plan vise le marathon quand le semi est 4 semaines avant', () => {
  const p = eng().plan(mon);
  assert.equal(p.c.id, 'm'); assert.match(p.why, /préparation/);
});

test('aucun footing plus long que la sortie longue', () => {
  const p = eng().plan(mon), long = p.sessions.find((s) => s.type === 'long');
  for (const s of p.sessions.filter((s) => s.type === 'ef' && s.sport === 'course')) assert.ok(!long || s.km <= long.km);
});

test('une sortie longue bloquée remplace celle du dimanche', () => {
  const wk = { [mon]: [{ id: mon + '-u1', sport: 'course', type: 'long', title: 'Longue', detail: '', km: 16, min: 95, hard: 1, date: iso(add(dt(mon), 1)), locked: true, src: 'user' }] };
  const p = eng({ wkStore: wk }).plan(mon), longs = p.sessions.filter((s) => s.type === 'long');
  assert.equal(longs.length, 1); assert.equal(longs[0].date, iso(add(dt(mon), 1)));
});

test('une séance retirée n’est pas reprogrammée', () => {
  const e = eng(), p = e.plan(mon), q = p.sessions.find((s) => s.hard >= 2);
  const wk = { [mon]: [{ ...strip(q), skip: true, locked: true }] };
  const p2 = eng({ wkStore: wk }).plan(mon);
  assert.equal(p2.sessions.filter((s) => s.hard >= 2).length, p.sessions.filter((s) => s.hard >= 2).length - 1);
});

test('coche verte seulement si la séance correspond', () => {
  const e = eng(), s = { sport: 'course', type: 'ef', km: 8, min: 45, hard: 0 };
  assert.equal(e.exactMatch(s, { t: 'R', km: 8.2, mt: 2700, re: 10 }), true);
  assert.equal(e.exactMatch(s, { t: 'R', km: 14, mt: 4800, re: 10 }), false);
  assert.equal(e.exactMatch(s, { t: 'B', km: 8, mt: 2700, re: 10 }), false);
});

test('VFC basse : la séance dure du jour devient facile', () => {
  // un mardi, jour habituel de séance de qualité
  const tue = iso(add(dt(mon), 1)), e = createEngine({ acts: [], comps: [mara], today: tue, ath: { pr: {}, prRecent: {} }, hrv: { low: true, hrv: 40, base: 60 } });
  const p = e.plan(mon);
  assert.ok(!p.sessions.some((s) => s.date === tue && s.hard >= 2));
});

test('VDOT : 5 km en 19:05 ≈ 52', () => { assert.ok(Math.abs(vdot(5, 1145) - 52.5) < 1); });

test('une séance vue par Strava et intervals.icu ne compte qu’une fois', () => {
  const rows = [{ source: 'strava', source_id: '1', date: today, t: 'R', km: 10, dp: 0, mt: 3000, et: 3000, re: 0 }, { source: 'intervals', source_id: 'i1', date: today, t: 'R', km: 10.1, dp: 0, mt: 3010, et: 3010, re: 55 }];
  const a = toActs(rows); assert.equal(a.length, 1); assert.equal(a[0].re, 55);
});

test('records : les plus récents seulement quand on le demande', () => {
  const acts = toActs([{ source: 'strava', source_id: '1', date: '2025-11-02', t: 'R', km: 5, mt: 1145, et: 1145, best_efforts: { 5: 1145 } }, { source: 'strava', source_id: '2', date: '2026-10-01', t: 'R', km: 5, mt: 1400, et: 1400, best_efforts: { 5: 1400 } }]);
  assert.equal(runRecords(acts, { today })['5'][0], 1145);
  assert.equal(runRecords(acts, { today, sinceDays: 183 })['5'][0], 1400);
});

test('VFC : basse si 15 % sous la moyenne des 7 nuits', () => {
  const w = [...Array(8)].map((_, i) => ({ date: iso(add(dt(today), -i)), hrv: i ? 60 : 48 }));
  assert.equal(hrvStatus(w, today).low, true);
});

test('conversion des activités Strava et intervals.icu', () => {
  const s = stravaRow('u', { id: 9, sport_type: 'VirtualRide', start_date_local: '2026-11-25T12:30:06Z', distance: 26830, total_elevation_gain: 168, moving_time: 2940, elapsed_time: 2940, suffer_score: 45 });
  assert.deepEqual([s.t, s.date, Math.round(s.km)], ['V', '2026-11-25', 27]);
  assert.equal(icuActivityRow('u', { id: 'x', source: 'STRAVA', distance: 0 }), null);
  assert.equal(icuActivityRow('u', { id: 'i1', type: 'Run', start_date_local: '2026-11-20T07:00:00', distance: 10000, moving_time: 3000, icu_training_load: 60 }).t, 'R');
  assert.deepEqual(bestEfforts({ best_efforts: [{ name: '5k', elapsed_time: 1200 }, { name: '10k', elapsed_time: 2500 }] }), { 5: 1200, 10: 2500 });
});

import { hrFit } from '../lib/data.js';
test('VO2max par la réserve cardiaque : stable et plausible', () => {
  // Sorties d'Antonin : ~10 km à 5:44/km pour ~150 bpm, FC max 204
  const runs = [[10.01, 3445, 152], [10.01, 3488, 150], [5.04, 1765, 148], [10.62, 3918, 148]].map(([km, mt, hr], i) => ({ d: iso(add(dt(today), -(i * 7 + 3))), t: 'R', km, mt, dp: 50, hr, hrx: 170 }));
  const f = hrFit(runs, { hrmaxZ: 204, today });
  assert.ok(f.vo2 > 52 && f.vo2 < 60, String(f.vo2));
  assert.equal(f.restAssumed, true);
  assert.equal(hrFit(runs.slice(0, 2), { hrmaxZ: 204, today }), null);
});
