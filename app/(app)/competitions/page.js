'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useData } from '@/components/DataProvider';
import CompForm from '@/components/CompForm';
import { Bar } from '@/components/ui';
import { D, dt, fr, fmtT, fdate, SPORT } from '@/lib/engine';

export default function Competitions() {
  const d = useData();
  const [fs, setFs] = useState('all'), [fw, setFw] = useState('all'), [so, setSo] = useState('date'), [form, setForm] = useState(null);
  useEffect(() => { if (typeof location !== 'undefined' && location.search.includes('nouvelle=1')) setForm({}); }, []);
  if (!d.ready) return <p className="note">Chargement…</p>;
  const e = d.engine;
  let L = d.comps.filter((c) => (fs === 'all' || c.sport === fs) && (fw === 'all' || (fw === 'up') === (c.date >= e.TODAY)));
  const R = new Map(L.map((c) => [c.id, e.analyze(c)]));
  L.sort(so === 'gap' ? (a, b) => Math.abs(b.jauge - R.get(b.id).model) - Math.abs(a.jauge - R.get(a.id).model) : so === 'prio' ? (a, b) => (a.prio || 'C').localeCompare(b.prio || 'C') || (a.date < b.date ? -1 : 1) : (a, b) => (a.date < b.date ? -1 : 1));
  return (<>
    <div className="head"><div><h1>Mes compétitions</h1><p>Ajoute aussi tes courses passées : elles servent à juger ta jauge.</p></div><button className="pri" onClick={() => setForm({})}>+ Ajouter une compétition</button></div>
    <div className="filters">
      <label>Discipline<select value={fs} onChange={(ev) => setFs(ev.target.value)}><option value="all">Toutes</option><option value="velo">Vélo route</option><option value="course">Course à pied</option><option value="trail">Trail</option></select></label>
      <label>Statut<select value={fw} onChange={(ev) => setFw(ev.target.value)}><option value="all">Toutes</option><option value="up">À venir</option><option value="past">Passées</option></select></label>
      <label>Trier par<select value={so} onChange={(ev) => setSo(ev.target.value)}><option value="date">Date</option><option value="gap">Écart de jauge</option><option value="prio">Priorité</option></select></label>
    </div>
    <div className="clist">
      {!d.comps.length && <div className="empty">Aucune compétition. Ajoute-en une : date, distance, dénivelé, objectif et ta jauge. Ton plan se construit tout seul ensuite.</div>}
      {d.comps.length > 0 && !L.length && <div className="empty">Aucune compétition pour ces filtres.</div>}
      {L.map((c) => { const r = R.get(c.id), days = Math.round((+r.race - +e.today) / D), o = r.past ? e.outcome(c) : null; return (
        <div key={c.id} className="citem">
          <div><div className="jj">{days > 0 ? 'J-' + days : days === 0 ? 'Jour J' : 'Fini'}</div><span className="pill na">Priorité {c.prio || 'B'}</span></div>
          <div><div className="nm">{c.name}</div><div className="note">{fdate(c.date)} · {SPORT[c.sport]} · {fr(c.km, 1)} km · {fr(c.dp || 0)} m D+ · {r.target ? 'objectif ' + fmtT(r.target) : 'finir'}</div>{o && <span className={'pill ' + (o.o ? 'ok' : 'ko')}>{o.o ? 'Réussi' : 'Raté'}</span>}</div>
          <div className="bars"><div><span>Ta jauge</span><Bar pct={+c.jauge} col="var(--ink)" /><b>{+c.jauge}%</b></div><div><span>Calculée</span><Bar pct={r.model} col="var(--acc)" /><b>{r.model}%</b></div></div>
          <div className="row act"><Link className="btn" href={`/analyse?c=${c.id}`} style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Analyser</Link><button onClick={() => setForm({ c })}>Modifier</button></div>
        </div>); })}
    </div>
    {form && <CompForm comp={form.c} onClose={() => setForm(null)} />}
  </>);
}
