// Synchronisation côté serveur : Strava, intervals.icu, Google Agenda.
import { supabaseAdmin } from './supabase/admin.js';
import { stravaToken, stravaGet, stravaRow, bestEfforts } from './providers/strava.js';
import { icuGet, icuActivityRow, icuWellnessRow } from './providers/intervals.js';
import { googleToken, gcal } from './providers/google.js';
import { createEngine, iso, add, dt, monOf, localToday, TAG } from './engine.js';
import { toActs, buildAthlete, hrvStatus } from './data.js';

const nowIso = () => new Date().toISOString();

async function setStatus(admin, userId, provider, status, meta) {
  const patch = { status, updated_at: nowIso() };
  if (status === 'ok') patch.last_sync = nowIso();
  if (meta) patch.meta = meta;
  await admin.from('connections').update(patch).eq('user_id', userId).eq('provider', provider);
}

export async function syncStrava(admin, conn, { full = false } = {}) {
  const tok = await stravaToken(admin, conn), userId = conn.user_id;
  const after = Math.floor((full || !conn.last_sync ? Date.now() - 400 * 864e5 : new Date(conn.last_sync).getTime() - 3 * 864e5) / 1000);
  let rows = [];
  for (let page = 1; page <= 6; page++) {
    const list = await stravaGet(tok, `/athlete/activities?after=${after}&per_page=200&page=${page}`);
    rows = rows.concat(list.map((a) => stravaRow(userId, a)));
    if (list.length < 200) break;
  }
  if (rows.length) await admin.from('activities').upsert(rows, { onConflict: 'user_id,source,source_id', ignoreDuplicates: false });
  // Profil, FTP et zones (une fois par jour suffit)
  const meta = conn.meta || {};
  if (!meta.athleteAt || Date.now() - new Date(meta.athleteAt).getTime() > 864e5) {
    const me = await stravaGet(tok, '/athlete');
    let zones = null; try { zones = await stravaGet(tok, '/athlete/zones'); } catch {}
    await admin.from('athlete').upsert({ user_id: userId, ftp: me.ftp || null, kg: me.weight || null, hr_zones: zones?.heart_rate?.zones || null, power_zones: zones?.power?.zones || null, updated_at: nowIso() });
    Object.assign(meta, { athleteAt: nowIso(), name: [me.firstname, me.lastname].filter(Boolean).join(' '), city: me.city || '' });
  }
  // Meilleurs efforts des courses récentes (15 par passage pour respecter les limites de Strava)
  const { data: runs } = await admin.from('activities').select('source_id').eq('user_id', userId).eq('source', 'strava').eq('t', 'R').is('best_efforts', null)
    .gte('date', iso(add(new Date(), -400))).gte('km', 1).order('date', { ascending: false }).limit(15);
  for (const r of runs || []) {
    try { const d = await stravaGet(tok, `/activities/${r.source_id}`); await admin.from('activities').update({ best_efforts: bestEfforts(d) }).eq('user_id', userId).eq('source', 'strava').eq('source_id', r.source_id); }
    catch (e) { if (e.code === 'rate_limited') break; }
  }
  await setStatus(admin, userId, 'strava', 'ok', meta);
  return rows.length;
}

export async function syncIntervals(admin, conn, { full = false } = {}) {
  const userId = conn.user_id, id = encodeURIComponent(conn.external_id), today = iso(new Date());
  const oldest = iso(add(new Date(), full || !conn.last_sync ? -400 : -10));
  const [acts, well] = await Promise.all([
    icuGet(conn, `/athlete/${id}/activities?oldest=${oldest}&newest=${today}`),
    icuGet(conn, `/athlete/${id}/wellness?oldest=${oldest}&newest=${today}`),
  ]);
  const rows = (acts || []).map((a) => icuActivityRow(userId, a)).filter(Boolean);
  if (rows.length) await admin.from('activities').upsert(rows, { onConflict: 'user_id,source,source_id' });
  const wr = (well || []).map((w) => icuWellnessRow(userId, w));
  if (wr.length) await admin.from('wellness').upsert(wr, { onConflict: 'user_id,date' });
  // FTP et poids depuis les réglages intervals.icu si Strava ne les donne pas
  try {
    const a = await icuGet(conn, `/athlete/${id}`), ride = (a.sportSettings || []).find((s) => (s.types || []).includes('Ride'));
    const { data: cur } = await admin.from('athlete').select('ftp,kg').eq('user_id', userId).maybeSingle();
    if (!cur?.ftp && ride?.ftp) await admin.from('athlete').upsert({ user_id: userId, ftp: ride.ftp, kg: cur?.kg || a.icu_weight || null, updated_at: nowIso() });
  } catch {}
  await setStatus(admin, userId, 'intervals', 'ok');
  return rows.length + wr.length;
}

// Charge toutes les données d'un utilisateur et crée le moteur.
export async function loadEngine(admin, userId, extra = {}) {
  const since = iso(add(new Date(), -420));
  const [{ data: prof }, { data: actRows }, { data: comps }, { data: weeks }, { data: athRow }, { data: well }] = await Promise.all([
    admin.from('profiles').select('*').eq('id', userId).maybeSingle(),
    admin.from('activities').select('*').eq('user_id', userId).gte('date', since),
    admin.from('competitions').select('*').eq('user_id', userId),
    admin.from('weeks').select('*').eq('user_id', userId).gte('mon', iso(add(new Date(), -120))),
    admin.from('athlete').select('*').eq('user_id', userId).maybeSingle(),
    admin.from('wellness').select('*').eq('user_id', userId).gte('date', iso(add(new Date(), -60))),
  ]);
  const tz = prof?.tz || 'Europe/Paris', today = localToday(tz), acts = toActs(actRows || []);
  const wkStore = Object.fromEntries((weeks || []).map((w) => [String(w.mon).slice(0, 10), w.sessions]));
  const ath = buildAthlete(athRow, acts, well, today);
  const engine = createEngine({ acts, comps: (comps || []).map(normComp), ath, wkStore, set: prof?.settings || {}, today, tz, hrv: hrvStatus(well, today), ...extra });
  return { engine, prof, tz, today, wkStore };
}
export const normComp = (c) => ({ ...c, date: String(c.date).slice(0, 10), created: c.created ? String(c.created).slice(0, 10) : undefined, km: +c.km, dp: +c.dp || 0 });

// Créneaux occupés des calendriers choisis ; nos propres séances (marquées jaugeId) sont mises à part.
export async function fetchBusy(tok, weeks, cals) {
  const busy = {}, own = {};
  for (const w of weeks) {
    const tMin = new Date(dt(w).getTime() - 2 * 864e5).toISOString(), tMax = new Date(dt(w).getTime() + 9 * 864e5).toISOString();
    busy[w] = [];
    for (const cal of cals || ['primary']) {
      let r; try { r = await gcal(tok, `/calendars/${encodeURIComponent(cal)}/events?timeMin=${tMin}&timeMax=${tMax}&singleEvents=true&maxResults=250`); } catch (e) { if (e.code === 'needs_reauth') throw e; continue; }
      for (const ev of r.items || []) {
        if (ev.status === 'cancelled') continue;
        const sid = ev.extendedProperties?.private?.jaugeId;
        if (sid) { own[sid] = ev; continue; }
        if (ev.transparency === 'transparent') continue;
        busy[w].push({ start: ev.start, end: ev.end, summary: ev.summary || 'Occupé' });
      }
    }
  }
  return { busy, own };
}

export async function syncGoogle(admin, conn) {
  const userId = conn.user_id, tok = await googleToken(admin, conn);
  const base = await loadEngine(admin, userId);
  const set = base.engine.set;
  if (!set.gauto) { await setStatus(admin, userId, 'google', 'ok'); return 0; }
  const thisMon = iso(monOf(dt(base.today))), weeks = [thisMon, iso(add(dt(thisMon), 7))];
  const { busy, own } = await fetchBusy(tok, weeks, set.cals);
  const { engine } = await loadEngine(admin, userId, { busy });
  const { data: mapRows } = await admin.from('gcal_events').select('*').eq('user_id', userId);
  const map = Object.fromEntries((mapRows || []).map((r) => [r.session_id, r]));
  for (const [sid, ev] of Object.entries(own)) if (!map[sid]) map[sid] = { session_id: sid, event_id: ev.id, hash: '', date: (ev.start.date || ev.start.dateTime || '').slice(0, 10) };
  const want = {};
  for (const w of weeks) {
    const p = engine.plan(w); engine.assignTimes(p);
    for (const s of p.sessions) {
      if (s.date < engine.TODAY || (s.st === 'done' && s.date > engine.TODAY)) continue;
      if (s.type !== 'race' && s.t0 === undefined) continue;
      want[s.id] = { e: engine.evOf(s), date: s.date };
    }
  }
  let n = 0;
  const body = (e, sid) => {
    const b = { summary: e.summary, description: e.description.replace(TAG, '').trim(), extendedProperties: { private: { jaugeId: sid } }, reminders: { useDefault: true } };
    if (e.allDay) { b.start = { date: e.startTime.slice(0, 10) }; b.end = { date: e.endTime.slice(0, 10) }; }
    else { b.start = { dateTime: e.startTime, timeZone: base.tz }; b.end = { dateTime: e.endTime, timeZone: base.tz }; }
    return b;
  };
  for (const [sid, x] of Object.entries(want)) {
    const cur = map[sid], hash = x.e.h;
    if (cur && cur.hash === hash) continue;
    let id = cur?.event_id;
    if (id) { try { await gcal(tok, `/calendars/primary/events/${encodeURIComponent(id)}?sendUpdates=none`, { method: 'PATCH', body: body(x.e, sid) }); } catch (e) { if (e.code === 'needs_reauth') throw e; id = null; } }
    if (!id) { const ev = await gcal(tok, `/calendars/primary/events?sendUpdates=none`, { method: 'POST', body: body(x.e, sid) }); id = ev.id; }
    await admin.from('gcal_events').upsert({ user_id: userId, session_id: sid, event_id: id, hash, date: x.date }); n++;
  }
  for (const [sid, cur] of Object.entries(map)) {
    if (want[sid] || (cur.date && cur.date < engine.TODAY)) continue;
    await gcal(tok, `/calendars/primary/events/${encodeURIComponent(cur.event_id)}?sendUpdates=none`, { method: 'DELETE' });
    await admin.from('gcal_events').delete().eq('user_id', userId).eq('session_id', sid); n++;
  }
  await setStatus(admin, userId, 'google', 'ok');
  return n;
}

// Synchronise tout pour un utilisateur ; chaque source échoue sans bloquer les autres.
export async function syncUser(userId, { full = false, only = null } = {}) {
  const admin = supabaseAdmin();
  const { data: conns } = await admin.from('connections').select('*').eq('user_id', userId);
  const res = {};
  const order = ['intervals', 'strava', 'google'];
  for (const p of order) {
    const c = (conns || []).find((x) => x.provider === p);
    if (!c || (only && !only.includes(p))) continue;
    try { res[p] = { ok: true, n: p === 'strava' ? await syncStrava(admin, c, { full }) : p === 'intervals' ? await syncIntervals(admin, c, { full }) : await syncGoogle(admin, c) }; }
    catch (e) { res[p] = { ok: false, error: e.message }; await setStatus(admin, userId, p, e.code === 'needs_reauth' ? 'needs_reauth' : 'error'); }
  }
  // Fige la semaine en cours (séances passées) pour garder l'historique du plan
  try {
    const { engine } = await loadEngine(admin, userId);
    engine.plan(iso(monOf(engine.today)));
    for (const [mon, sessions] of Object.entries(engine.toSave)) await admin.from('weeks').upsert({ user_id: userId, mon, sessions, updated_at: nowIso() });
  } catch {}
  return res;
}
