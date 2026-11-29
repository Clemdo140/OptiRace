'use client';
import { useEffect, useMemo, useState } from 'react';
import { useData } from '@/components/DataProvider';
import { sCol, Lock } from '@/components/ui';
import SessionForm from '@/components/SessionForm';
import { createEngine, D, DAYS, dt, iso, add, monOf, fr, fmtT, fmtD, fdate, hhmm, formLabel, strip } from '@/lib/engine';

const ADV = { Base: 'Phase de base : beaucoup d’endurance, peu d’intensité.', Construction: 'Construction : le volume monte d’environ 8 % par semaine, avec deux séances de qualité.', Spécifique: 'Spécifique : on travaille l’allure du jour J.', Affûtage: 'Affûtage : volume réduit de 40 %, on garde un peu de rythme. Dors bien.', 'Semaine de course': 'Semaine de course : rien de nouveau, juste rester vif.' };
const TN = { R: 'Course', B: 'Vélo', V: 'Home-trainer', M: 'Muscu', O: 'Autre' };

export default function Planning() {
  const d = useData();
  const [week, setWeek] = useState(null), [busy, setBusy] = useState({}), [form, setForm] = useState(null);
  const e0 = d.engine, thisMon = e0 ? iso(monOf(e0.today)) : null, mon = week || thisMon;
  const hasGoogle = d.conns?.some((c) => c.provider === 'google');
  useEffect(() => {
    if (!mon || !hasGoogle || busy[mon] !== undefined) return;
    setBusy((b) => ({ ...b, [mon]: null }));
    fetch(`/api/busy?mon=${mon}`).then((r) => r.json()).then((j) => setBusy((b) => ({ ...b, [mon]: j.busy || [] }))).catch(() => {});
  }, [mon, hasGoogle, busy]);
  // Moteur enrichi des créneaux occupés de la semaine affichée
  const e = useMemo(() => d.ready ? createEngine({ acts: d.acts, comps: d.comps, ath: d.ath, wkStore: d.wkStore, set: d.set, today: d.today, tz: d.tz, hrv: d.hrv, busy: busy[mon] ? { [mon]: busy[mon] } : {} }) : null, [d, busy, mon]);
  if (!d.ready || !e) return <p className="note">Chargement…</p>;
  const p = e.plan(mon), hasB = e.assignTimes(p), m = dt(mon), done = p.sessions.filter((s) => s.st === 'done').length;
  const volDone = d.acts.filter((a) => a.d >= mon && a.d <= iso(add(m, 6)) && a.f === p.fam).reduce((s, a) => s + a.km, 0);
  const [fl, fc] = formLabel(p.form.tsb);
  const list = () => [...p.sessions.map((s) => ({ ...s })), ...(p.sessions.tomb || []).map((s) => ({ ...s }))];
  async function edit(id, patch, remove) {
    const L = list(); let s = L.find((x) => x.id === id);
    if (!s) { s = { id, ...patch }; L.push(s); } else Object.assign(s, patch);
    if (remove) { s.skip = true; s.locked = true; }
    await d.saveWeek(mon, L.map(strip));
  }
  const weeks = [...Array(17)].map((_, i) => iso(add(dt(thisMon), (i - 8) * 7)));
  return (<>
    <div className="head"><div><h1>Planning</h1><p>{p.c ? `Objectif : ${p.c.name} (${fdate(p.c.date, { day: 'numeric', month: 'long' })}) · phase ${p.phase}${p.why ? ' · ' + p.why : ''}` : 'Aucune compétition à venir : plan d’entretien.'}</p></div>
      <div className="wnav"><button aria-label="Semaine précédente" onClick={() => setWeek(iso(add(m, -7)))}>◀</button>
        <select value={mon} onChange={(ev) => setWeek(ev.target.value)}>{(weeks.includes(mon) ? weeks : [mon, ...weeks]).map((w) => <option key={w} value={w}>Sem. du {fdate(w, { day: 'numeric', month: 'short' })}{w === thisMon ? ' (cette semaine)' : ''}</option>)}</select>
        <button aria-label="Semaine suivante" onClick={() => setWeek(iso(add(m, 7)))}>▶</button></div></div>
    <div className="kpis">
      <div className="kpi"><small>Séances pour réussir</small><span className="num">{p.sessions.filter((s) => s.type !== 'race').length}</span></div>
      <div className="kpi"><small>Faites comme prévu</small><span className="num">{done} / {p.sessions.length}</span></div>
      <div className="kpi"><small>Volume {p.fam === 'velo' ? 'vélo' : 'course'}</small><span className="num">{fr(volDone)} / {fr(p.V)} km</span></div>
      <div className="kpi"><small>Forme</small><span className="num">{p.form.tsb > 0 ? '+' : ''}{fr(p.form.tsb)}</span> <span className={'pill ' + fc}>{fl}</span></div>
    </div>
    <p className="advice">{[ADV[p.phase], ...p.note].filter(Boolean).join(' ')}</p>
    <div className="wk">
      {DAYS.map((name, i) => {
        const ds = iso(add(m, i)), ss = p.sessions.filter((s) => s.date === ds), ex = p.extra.filter((a) => a.d === ds), bb = hasB ? e.busyOn(ds) : [];
        return (
          <div key={ds} className={'day' + (ds === e.TODAY ? ' today' : '') + (i === +e.set.rest && !ss.length ? ' rest' : '')}>
            <div className="dh"><span>{name}</span><b>{dt(ds).getDate()}</b></div>
            {ss.map((s) => {
              const past = s.date < e.TODAY, editable = s.type !== 'race' && !past, lk = !!s.locked;
              const st = s.st === 'done' ? <span style={{ color: 'var(--good)' }}>✓ faite comme prévu</span> : s.st === 'diff' ? <span style={{ color: '#b7791f' }}>≈ faite autrement</span> : s.st === 'miss' ? 'manquée' : s.st === 'before' ? 'avant le début du plan' : null;
              return (
                <details key={s.id} className={'ses ' + (s.st || '') + (s.type === 'race' ? ' race' : '')} style={{ '--c': sCol(s) }}>
                  <summary><span className="t">{s.title}{s.type !== 'race' && <span className="lk" title={lk ? 'Bloquée : l’app ne la change pas' : 'Ouverte : l’app peut l’ajuster'}><Lock open={!lk} /></span>}</span>
                    <span className="m">{s.t0 !== undefined && !past && s.st !== 'done' && <b>{hhmm(s.t0)}–{hhmm(s.t1)} · </b>}{s.sport === 'renfo' ? 'Renfo' : s.sport === 'velo' ? 'Vélo' : 'Course'} · {fmtD(s.min)}{s.noSlot && !past && <span style={{ color: 'var(--bad)' }}> · aucun créneau libre</span>}{st && <> · {st}</>}</span></summary>
                  <div className="b"><span>{s.detail}</span>
                    {s.done && <span className="note">Activité : {TN[s.done.t]} {s.done.km ? fr(s.done.km, 1) + ' km · ' : ''}{fmtT(s.done.mt)}{e.hardAct(s.done) ? ' · intense' : ''}</span>}
                    {editable && <div className="row" style={{ gap: 6 }}>
                      <button style={{ minHeight: 36, padding: '0 10px' }} onClick={() => edit(s.id, { locked: !lk }).then(() => d.say(lk ? 'Séance débloquée : l’app peut l’ajuster.' : 'Séance bloquée.'))}><Lock open={lk} /> {lk ? 'Débloquer' : 'Bloquer'}</button>
                      <button style={{ minHeight: 36, padding: '0 10px' }} onClick={() => setForm({ s })}>Modifier</button>
                      <button style={{ minHeight: 36, padding: '0 10px' }} onClick={() => edit(s.id, {}, true).then(() => d.say('Séance retirée : l’app ne la reprogramme pas.'))}>Retirer</button></div>}
                  </div>
                </details>);
            })}
            {bb.length > 0 && <div className="note" style={{ fontSize: 12 }}>{bb.slice(0, 3).map((x, k) => <div key={k}>Occupé {hhmm(x.a)}–{hhmm(Math.min(x.b, 1439))} · {String(x.t).slice(0, 28)}</div>)}{bb.length > 3 && <div>+{bb.length - 3} autres</div>}</div>}
            {ex.map((a, k) => <div key={k} className="stv">{a.src === 'intervals' ? 'Garmin' : 'Strava'} · <b>{TN[a.t]}</b>{a.km ? ' ' + fr(a.km, 1) + ' km' : ''} · {fmtT(a.mt)}</div>)}
            {ds >= e.TODAY && <button className="addS" onClick={() => setForm({ day: ds })}>+ séance</button>}
          </div>);
      })}
    </div>
    <p className="note">Cadenas ouvert : l&apos;app peut ajuster la séance selon ce que tu fais vraiment. Cadenas fermé : elle ne bouge plus. Coche verte seulement si l&apos;activité correspond (même jour, même sport, volume à ±25 %, même intensité) ; « ≈ » si tu as fait autre chose.</p>
    <Settings />
    {form && <SessionForm session={form.s} day={form.day} mon={mon} today={e.TODAY} onClose={() => setForm(null)} onSave={async (patch) => { await edit(form.s?.id || `${mon}-u${Date.now().toString(36)}`, patch); setForm(null); d.say(patch.locked ? 'Séance bloquée : le reste de la semaine s’adapte.' : 'Séance enregistrée.'); }} />}
  </>);
}

function Settings() {
  const d = useData(), s = d.set, g = d.conns.find((c) => c.provider === 'google'), cals = g?.meta?.calendars || [];
  const ch = (k, num = true) => (ev) => d.saveSettings({ [k]: num ? +ev.target.value : ev.target.value });
  return (
    <details className="fold" style={{ marginTop: 16 }}><summary className="sum2"><h3>Réglages du plan</h3></summary><div className="in">
      <div className="filters">
        <label>Séances max par semaine<select value={s.maxS} onChange={ch('maxS')}>{[3, 4, 5, 6, 7, 8].map((v) => <option key={v} value={v}>{v} séances</option>)}</select></label>
        <label>Jour de sortie longue<select value={s.longDay} onChange={ch('longDay')}>{DAYS.map((n, i) => <option key={i} value={i}>{n}</option>)}</select></label>
        <label>Jour de repos<select value={s.rest} onChange={ch('rest')}>{DAYS.map((n, i) => <option key={i} value={i}>{n}</option>)}</select></label>
        <label>Course à pied en plus (compét. vélo)<select value={s.run} onChange={ch('run')}><option value={1}>Oui</option><option value={0}>Non</option></select></label>
        <label>Renfo / gainage<select value={s.str} onChange={ch('str')}><option value={1}>1 séance par semaine</option><option value={0}>Non</option></select></label>
        <label>Séances à partir de<select value={s.h0} onChange={ch('h0')}>{[5, 6, 7, 8, 9, 10, 11, 12].map((v) => <option key={v} value={v}>{v} h</option>)}</select></label>
        <label>Séances jusqu&apos;à<select value={s.h1} onChange={ch('h1')}>{[17, 18, 19, 20, 21, 22, 23].map((v) => <option key={v} value={v}>{v} h</option>)}</select></label>
        <label>Synchro Google Agenda<select value={s.gauto} onChange={ch('gauto')}><option value={1}>Automatique</option><option value={0}>Désactivée</option></select></label>
      </div>
      {g && <><h3 style={{ margin: '10px 0 8px' }}>Calendriers qui bloquent des créneaux</h3><div style={{ display: 'grid', gap: 6 }}>
        {cals.map((c) => <label key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'center', fontWeight: 400 }}><input type="checkbox" style={{ width: 20, minHeight: 20 }} checked={(s.cals || ['primary']).includes(c.id)} onChange={(ev) => { const x = new Set(s.cals || ['primary']); ev.target.checked ? x.add(c.id) : x.delete(c.id); d.saveSettings({ cals: [...x] }); }} />{c.name}{c.primary ? ' (principal)' : ''}</label>)}
      </div></>}
      <p className="note">Le nombre de séances proposé dépend de la course et de ta préparation ; ce réglage fixe seulement le plafond.</p>
    </div></details>);
}
