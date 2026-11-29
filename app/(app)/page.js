'use client';
import Link from 'next/link';
import { useData } from '@/components/DataProvider';
import { Gauge, Verdict, sCol, Bar } from '@/components/ui';
import { D, dt, iso, monOf, fr, fmtT, fmtD, fdate, SPORT, formLabel } from '@/lib/engine';

export default function Home() {
  const d = useData();
  if (!d.ready) return <p className="note">Chargement…</p>;
  const e = d.engine, T = e.planTarget(), c = T.c, r = e.analyze(c), days = Math.round((+r.race - +e.today) / D);
  const f = e.formAt(e.today), [fl, fc] = formLabel(f.tsb);
  const p = e.plan(iso(monOf(e.today))), tod = p.sessions.filter((s) => s.date === e.TODAY);
  const done = p.sessions.filter((s) => s.st === 'done').length, km = d.acts.filter((a) => a.d >= p.mon && a.d <= e.TODAY && a.f === p.fam).reduce((s, a) => s + a.km, 0);
  const noSource = !d.conns.length;
  return (<>
    <div className="head"><div><h1>Salut {d.prof?.name || ''}</h1><p>{e.today.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · {c.example ? 'ajoute ta première compétition pour démarrer' : `ton plan prépare : ${c.name}${T.why ? ` (${T.why})` : ''}`}</p></div></div>
    {noSource && <div className="banner">Aucune source de données : <Link href="/connexions">connecte Strava ou intervals.icu (Garmin)</Link> pour que l&apos;app voie tes entraînements.</div>}
    <div className="hero">
      <div className="bib">
        {c.example && <p style={{ margin: '0 0 6px', fontSize: 13, color: '#9a3412' }}>Exemple : ajoute ta propre compétition</p>}
        <div className="num jj">{days > 0 ? 'J-' + days : days === 0 ? 'Jour J' : 'Terminé'}</div><div className="num nm">{c.name}</div>
        <dl><dt>Date</dt><dd>{fdate(c.date)}</dd><dt>Parcours</dt><dd>{SPORT[c.sport]} · {fr(c.km, 1)} km · {fr(c.dp || 0)} m D+</dd><dt>Objectif</dt><dd>{r.target ? fmtT(r.target) : 'Finir'}</dd><dt>Ta jauge</dt><dd>{+c.jauge} %</dd></dl>
        <div className="row">{c.example ? <Link className="btn pri" href="/competitions?nouvelle=1" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Ajouter la mienne</Link> : <Link className="btn pri" href={`/analyse?c=${c.id}`} style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Voir l&apos;analyse</Link>}</div>
      </div>
      <div className="dial"><Gauge user={+c.jauge} model={r.model} now={r.now} /><p className="verdict"><Verdict j={+c.jauge} m={r.model} /></p>
        <div className="legend"><span><i />Jauge calculée</span><span><i className="u" />Ta jauge</span></div></div>
    </div>
    <div className="cards">
      <div className="card"><h3>Aujourd&apos;hui</h3>
        {tod.length ? tod.map((s) => <div key={s.id}><p style={{ margin: '8px 0' }}><span className="pill" style={{ background: sCol(s), color: '#fff' }}>{s.sport === 'velo' ? 'Vélo' : s.sport === 'renfo' ? 'Renfo' : 'Course'}</span> <b>{s.title}</b> · {fmtD(s.min)}{s.st === 'done' && <span className="pill ok"> Faite</span>}</p><p className="note" style={{ margin: 0 }}>{s.detail}</p></div>) : <p>Repos ou séance libre aujourd&apos;hui.</p>}
        {d.hrv?.low && <p className="advice" style={{ marginTop: 12 }}>VFC basse ce matin ({Math.round(d.hrv.hrv)} ms contre {Math.round(d.hrv.base)} en moyenne) : {p.note.some((n) => n.startsWith('VFC basse')) ? 'la séance dure du jour devient facile.' : 'privilégie une séance facile aujourd’hui.'}</p>}
      </div>
      <div className="card"><h3>Cette semaine</h3><div className="big">{done} / {p.sessions.length}</div><p className="note" style={{ margin: '4px 0 10px' }}>séances faites · phase {p.phase.toLowerCase()}</p><Bar pct={p.sessions.length ? (done / p.sessions.length) * 100 : 0} col="var(--good)" /><p className="note">{fr(km)} km {p.fam === 'velo' ? 'de vélo' : 'de course'} sur {fr(p.V)} km visés</p><Link href="/planning">Ouvrir le planning</Link></div>
      <div className="card"><h3>Forme</h3><div className="big">{f.tsb > 0 ? '+' : ''}{fr(f.tsb)}</div><p style={{ margin: '6px 0' }}><span className={'pill ' + fc}>{fl}</span></p><p className="note">Fitness {fr(f.ctl)} · fatigue {fr(f.atl)}, calculées depuis la charge de tes activités (estimation de l&apos;app).</p></div>
      {(d.ath.hrv || d.ath.sleep) && <div className="card"><h3>Récupération (Garmin)</h3>
        {d.ath.hrv && <p>VFC : <b>{Math.round(d.ath.hrv.v)} ms</b>{d.hrv && <span className="note"> · moyenne 7 nuits {Math.round(d.hrv.base)} ms</span>}</p>}
        {d.ath.rhr && <p>FC au repos : <b>{Math.round(d.ath.rhr.v)} bpm</b></p>}
        {d.ath.sleep && <p>Sommeil : <b>{fmtD(d.ath.sleep.v / 60)}</b> <span className="note">({fdate(d.ath.sleep.date, { day: 'numeric', month: 'short' })})</span></p>}
        <p className="note">Source : Garmin via intervals.icu.</p></div>}
    </div>
  </>);
}
