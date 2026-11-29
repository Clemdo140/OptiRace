'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase/client';
import { createEngine, iso, add, dt, localToday, DEFAULT_SET, strip } from '@/lib/engine';
import { toActs, buildAthlete, hrvStatus } from '@/lib/data';
import { demoData } from '@/lib/demo';
const DEMO = process.env.NEXT_PUBLIC_DEMO === '1';

const Ctx = createContext(null);
export const useData = () => useContext(Ctx);
const normComp = (c) => ({ ...c, date: String(c.date).slice(0, 10), created: c.created ? String(c.created).slice(0, 10) : undefined, km: +c.km, dp: +c.dp || 0 });

export default function DataProvider({ userId, children }) {
  const sb = supabaseBrowser();
  const [raw, setRaw] = useState(null);
  const [error, setError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState('');
  const tzRef = useRef(Intl.DateTimeFormat().resolvedOptions().timeZone);

  const load = useCallback(async () => {
    if (DEMO) { setRaw((r) => r || demoData()); return; }
    const since = iso(add(new Date(), -420));
    const q = await Promise.all([
      sb.from('profiles').select('*').eq('id', userId).maybeSingle(),
      sb.from('competitions').select('*').eq('user_id', userId),
      sb.from('weeks').select('*').eq('user_id', userId).gte('mon', iso(add(new Date(), -150))),
      sb.from('activities').select('source,source_id,date,t,name,km,dp,mt,et,re,avg_hr,max_hr,best_efforts').eq('user_id', userId).gte('date', since).limit(5000),
      sb.from('wellness').select('*').eq('user_id', userId).gte('date', iso(add(new Date(), -90))),
      sb.from('athlete').select('*').eq('user_id', userId).maybeSingle(),
      sb.from('connection_status').select('*').eq('user_id', userId),
    ]);
    const bad = q.find((r) => r.error);
    if (bad) { setError(bad.error.message); return; }
    const [prof, comps, weeks, acts, well, ath, conns] = q.map((r) => r.data);
    // Enregistre le fuseau du navigateur : le serveur s'en sert pour placer les séances.
    if (prof && prof.tz !== tzRef.current) sb.from('profiles').update({ tz: tzRef.current }).eq('id', userId).then(() => {});
    setRaw({ prof: prof || {}, comps: (comps || []).map(normComp), weeks: weeks || [], acts: acts || [], well: well || [], ath, conns: conns || [] });
  }, [sb, userId]);

  useEffect(() => { load(); }, [load]);

  const say = useCallback((t) => { setToast(t); clearTimeout(say.t); say.t = setTimeout(() => setToast(''), 2800); }, []);

  const model = useMemo(() => {
    if (!raw) return null;
    const tz = tzRef.current, today = localToday(tz), acts = toActs(raw.acts);
    const wkStore = Object.fromEntries(raw.weeks.map((w) => [String(w.mon).slice(0, 10), w.sessions]));
    const ath = buildAthlete(raw.ath, acts, raw.well, today);
    const set = { ...DEFAULT_SET, ...(raw.prof.settings || {}) };
    const hrv = hrvStatus(raw.well, today);
    const engine = createEngine({ acts, comps: raw.comps, ath, wkStore, set, today, tz, hrv });
    return { engine, acts, ath, set, wkStore, tz, today, well: raw.well, conns: raw.conns, prof: raw.prof, comps: raw.comps, hrv };
  }, [raw]);

  // Fige la semaine en cours dès qu'elle change (historique du plan).
  useEffect(() => {
    if (!model || DEMO) return;
    const e = model.engine; e.plan(iso(add(e.today, -((e.today.getDay() + 6) % 7))));
    for (const [mon, sessions] of Object.entries(e.toSave)) {
      const cur = JSON.stringify((model.wkStore[mon] || []).map(strip));
      if (cur !== JSON.stringify(sessions)) sb.from('weeks').upsert({ user_id: userId, mon, sessions, updated_at: new Date().toISOString() }).then(() => {});
    }
  }, [model, sb, userId]);

  const demoApi = useMemo(() => ({
    reload: async () => {}, say,
    async saveComp(c) { setRaw((r) => ({ ...r, comps: c.id ? r.comps.map((x) => (x.id === c.id ? { ...x, ...c } : x)) : [...r.comps, { ...c, id: 'c' + Date.now(), created: iso(new Date()) }] })); },
    async delComp(id) { setRaw((r) => ({ ...r, comps: r.comps.filter((x) => x.id !== id) })); },
    async saveSettings(patch) { setRaw((r) => ({ ...r, prof: { ...r.prof, settings: { ...r.prof.settings, ...patch } } })); },
    async saveWeek(mon, sessions) { setRaw((r) => ({ ...r, weeks: [...r.weeks.filter((w) => String(w.mon) !== mon), { mon, sessions: sessions.map(strip) }] })); },
    async sync() { say('Mode démo : pas de synchronisation.'); return {}; }, syncSoon() {},
  }), [say]);
  const api = useMemo(() => ({
    reload: load, say,
    async saveComp(c) {
      const row = { name: c.name, sport: c.sport, date: c.date, km: c.km, dp: c.dp, prio: c.prio, th: c.th, tm: c.tm, ts: c.ts, jauge: c.jauge, out: c.out, note: c.note, user_id: userId };
      const r = c.id ? await sb.from('competitions').update(row).eq('id', c.id) : await sb.from('competitions').insert({ ...row, created: iso(new Date()) });
      if (r.error) throw r.error; await load(); api.syncSoon();
    },
    async delComp(id) { const r = await sb.from('competitions').delete().eq('id', id); if (r.error) throw r.error; await load(); api.syncSoon(); },
    async saveSettings(patch) {
      const settings = { ...(raw?.prof.settings || {}), ...patch };
      const r = await sb.from('profiles').update({ settings }).eq('id', userId); if (r.error) throw r.error; await load(); api.syncSoon();
    },
    async saveWeek(mon, sessions) {
      const r = await sb.from('weeks').upsert({ user_id: userId, mon, sessions: sessions.map(strip), updated_at: new Date().toISOString() });
      if (r.error) throw r.error; await load(); api.syncSoon();
    },
    async sync(only) {
      setSyncing(true);
      try { const r = await fetch('/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ only }) }); const j = await r.json(); await load(); return j; }
      finally { setSyncing(false); }
    },
    // Après un changement du plan : Google Agenda suit, sans bloquer l'interface.
    syncSoon() { clearTimeout(api._t); api._t = setTimeout(() => { if (raw?.conns.some((c) => c.provider === 'google')) fetch('/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ only: ['google'] }) }).then(load); }, 2500); },
  }), [sb, userId, load, raw, say]);

  // Actualisation automatique toutes les 10 minutes quand la page est visible.
  useEffect(() => {
    if (DEMO) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') api.sync(); }, 10 * 60e3);
    return () => clearInterval(t);
  }, [api]);

  if (error) return <div className="banner" style={{ margin: 24 }}>Impossible de charger tes données : {error}</div>;
  return <Ctx.Provider value={{ ...model, ready: !!model, syncing, demo: DEMO, ...(DEMO ? demoApi : api) }}>{children}<div className={'toast' + (toast ? ' on' : '')} role="status">{toast}</div></Ctx.Provider>;
}
