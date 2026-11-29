'use client';
import { useEffect, useState } from 'react';
import { useData } from '@/components/DataProvider';
import { Bar, scoreCol, FormChart } from '@/components/ui';
import { D, dt, fr, fmtT, pace, fdate, SPORT } from '@/lib/engine';

export default function Analyse() {
  const d = useData(); const [sel, setSel] = useState(null);
  useEffect(() => { const q = new URLSearchParams(location.search).get('c'); if (q) setSel(q); }, []);
  if (!d.ready) return <p className="note">Chargement…</p>;
  const e = d.engine, L = e.list(), c = L.find((x) => x.id === sel) || e.planTarget().c, r = e.analyze(c);
  const top = (k, n) => r.w6.slice().sort((a, b) => b[k] - a[k]).slice(0, n);
  const T = r.target || r.predP, hrs = T / 3600, carb = hrs < 1 ? 0 : hrs < 2.5 ? 45 : 75, P = e.P();
  const body = {
    end: <><p>Ta plus longue séance des 6 dernières semaines : <b>{fr(r.L, 1)} km</b>. Cible : <b>{fr(r.ratio * r.Dk)} km</b> ({fr(r.ratio * 100)} % de la distance).</p><table><tbody>{top('km', 3).map((a, i) => <tr key={i}><td>{fdate(a.d, { day: 'numeric', month: 'short' })}</td><td className="n">{fr(a.km, 1)} km</td><td className="n">{fmtT(a.mt)}</td></tr>)}</tbody></table></>,
    vol: <VolChart e={e} r={r} acts={d.acts} />,
    dp: <><p>Plus grosse séance : <b>{fr(r.M)} m D+</b> (cible {fr(0.7 * r.Dp)} m). Moyenne : <b>{fr(r.Wd)} m/semaine</b> pour {fr(r.Dp)} m le jour J.</p></>,
    reg: <><p>Semaines avec au moins 2 séances : <b>{r.reg} sur 6</b>.</p><div className="row">{r.wk.map((n, i) => <span key={i} className={'pill ' + (n >= 2 ? 'ok' : n ? 'mid' : 'ko')}>S-{6 - i} : {n} séance{n > 1 ? 's' : ''}</span>)}</div></>,
    pace: <><p>Prédiction aujourd&apos;hui <b>{fmtT(r.pred)}</b>, au jour J <b>{fmtT(r.predP)}</b>, pour un objectif de <b>{fmtT(r.target)}</b>{r.target ? ` (${pace(r.target / r.Dk)})` : ''}.</p>{isFinite(r.pot) && <p>Potentiel d&apos;après ton record récent ({fr(r.potSrc.d, 1)} km en {fmtT(r.potSrc.t0)}, {fdate(r.potSrc.date, { month: 'short', year: 'numeric' })}) : <b>{fmtT(r.pot)}</b>.</p>}<p className="note">Calculé sur {r.P.length} séance(s) récente(s) : moyenne des 2 meilleures{r.fam === 'course' ? ', bonus jour J −3 %' : ''}.</p></>,
  };
  return (<>
    <div className="head"><div><h1>{c.name}</h1><p>{fdate(c.date)} · {SPORT[c.sport]} · {fr(c.km, 1)} km · {fr(c.dp || 0)} m D+{c.example ? ' · exemple' : ''}</p></div>
      <label style={{ minWidth: 260 }}>Compétition analysée<select value={c.id} onChange={(ev) => setSel(ev.target.value)}>{L.map((x) => <option key={x.id} value={x.id}>{x.name} · {fdate(x.date, { day: 'numeric', month: 'short', year: 'numeric' })}</option>)}</select></label></div>
    <div className="kpis">
      <div className="kpi"><small>Jauge calculée {r.past ? '' : '(jour J)'}</small><span className="num">{r.model} %</span></div>
      <div className="kpi"><small>Aujourd&apos;hui</small><span className="num">{r.now} %</span></div>
      <div className="kpi"><small>Ta jauge</small><span className="num">{+c.jauge} %</span></div>
      <div className="kpi"><small>Prédiction {r.past ? '' : 'jour J'}</small><span className="num">{fmtT(r.predP)}</span></div>
    </div>
    {r.parts.map((p, i) => <details key={p.k} className="fold" open={i === 0}><summary><h3>{p.lb} <span className="note">· poids {p.w}</span></h3><Bar pct={p.s * 100} proj={p.sp * 100} col={scoreCol(p.s)} /><span className="vl">{Math.round(p.s * 100)}</span></summary><div className="in">{body[p.k]}</div></details>)}
    <details className="fold"><summary className="sum2"><h3>Forme et fatigue</h3></summary><div className="in"><FormChart series={e.loadSeries(e.today, 84)} /><div className="legend" style={{ color: 'var(--mut)' }}><span><i style={{ background: 'var(--run)' }} />Fitness (42 j)</span><span><i />Fatigue (7 j)</span><span><i style={{ background: 'var(--good)' }} />Forme</span></div><p className="note">Le jour J, vise une forme entre +5 et +15 : c&apos;est le but de l&apos;affûtage. Calculé par l&apos;app à partir de la charge de tes activités.</p></div></details>
    <details className="fold"><summary className="sum2"><h3>Plan jour J</h3></summary><div className="in">{isFinite(T) ? <><table><tbody>
      <tr><td>Temps visé</td><td className="n">{fmtT(T)}</td></tr>
      <tr><td>{r.fam === 'velo' ? 'Vitesse moyenne' : 'Allure moyenne'}</td><td className="n">{r.fam === 'velo' ? fr(r.Dk / hrs, 1) + ' km/h' : pace(T / r.Dk)}</td></tr>
      <tr><td>Départ</td><td className="n">{r.fam === 'velo' ? 'premières 20 min sous ' + P.ss0 : 'premier km 5 s/km plus lent'}</td></tr>
      <tr><td>Glucides</td><td className="n">{carb ? `${carb} g/h · ~${fr(carb * hrs)} g au total` : 'pas nécessaire'}</td></tr>
      <tr><td>Eau</td><td className="n">400–700 ml/h · ~{fr(0.55 * hrs, 1)} l</td></tr>
      <tr><td>Sodium</td><td className="n">{hrs > 1.5 ? '300–600 mg/h' : 'pas nécessaire'}</td></tr>
      <tr><td>Dernier repas</td><td className="n">3 h avant le départ</td></tr></tbody></table><p className="note">Repères généraux, à tester à l&apos;entraînement avant le jour J.</p></> : <p>Fixe un objectif de temps pour obtenir le plan.</p>}</div></details>
    <details className="fold"><summary className="sum2"><h3>Comment la jauge est calculée</h3></summary><div className="in"><ul>
      <li><b>Endurance (25)</b> : plus longue séance sur 6 semaines par rapport à la distance.</li><li><b>Volume (20)</b> : moyenne sur 4 semaines par rapport au volume visé.</li>
      <li><b>Dénivelé (15, 25 en trail)</b> : plus grosse séance et D+ par semaine. Ignoré sous 150 m.</li><li><b>Régularité (15)</b> : semaines avec au moins 2 séances, sur 6.</li>
      <li><b>Allure (25)</b> : prédiction par rapport à l&apos;objectif ; 0 si elle est 20 % plus lente.</li><li><b>Projection</b> : chaque critère comble 70 % de son retard en 10 semaines ; l&apos;allure se rapproche de ton potentiel (records de moins de 6 mois).</li>
    </ul><p className="note">Ce sont des estimations de l&apos;app.</p></div></details>
  </>);
}

function VolChart({ r, acts }) {
  const e = +r.end, vals = [];
  for (let w = 11; w >= 0; w--) { const s = e - (w + 1) * 7 * D; vals.push({ km: acts.filter((a) => a.f === r.fam && +dt(a.d) >= s && +dt(a.d) < s + 7 * D).reduce((t, a) => t + a.km, 0), s: new Date(s + D), in: w < 4 }); }
  const mx = Math.max(r.req, ...vals.map((v) => v.km)) * 1.1 || 1;
  return (<><p>Moyenne sur 4 semaines : <b>{fr(r.W)} km</b>, cible <b>{fr(r.req)} km</b>.</p>
    <div className="weeks">{vals.map((v, i) => <div key={i} className={'w' + (v.in ? ' in' : '')} style={{ height: `${((v.km / mx) * 100).toFixed(1)}%` }} title={`${fr(v.km)} km`} />)}<div className="req" style={{ bottom: `${((r.req / mx) * 100).toFixed(1)}%` }}><span>cible {fr(r.req)} km</span></div></div>
    <div className="wl">{vals.map((v, i) => <span key={i}>{v.s.toLocaleDateString('fr-FR', { day: 'numeric', month: 'numeric' })}</span>)}</div></>);
}
