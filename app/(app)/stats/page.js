'use client';
import { useState } from 'react';
import { useData } from '@/components/DataProvider';
import { Kpi, Bar } from '@/components/ui';
import { D, dt, fr, fmtT, pace, fdate, vdot } from '@/lib/engine';
import { runRecords, RUN_DIST } from '@/lib/data';

export default function Stats() {
  const d = useData(); const [sp, setSp] = useState('run');
  const y0 = new Date().getFullYear(); const [yr, setYr] = useState(String(y0));
  if (!d.ready) return <p className="note">Chargement…</p>;
  const e = d.engine, today = e.TODAY, acts = d.acts;
  const old = (date) => { const m = Math.round((+e.today - +dt(date)) / (30.4 * D)); return m >= 6 ? <b style={{ color: 'var(--bad)' }}> · record d&apos;il y a {m} mois : ta forme actuelle peut être différente</b> : null; };
  const train = (fam) => { const f = acts.filter((a) => a.f === fam && +dt(a.d) >= +e.today - 84 * D); return { n: f.length, km: f.reduce((s, a) => s + a.km, 0) / 12, h: f.reduce((s, a) => s + a.mt, 0) / 12 / 3600, long: Math.max(0, ...f.map((a) => a.km)), dp: f.reduce((s, a) => s + a.dp, 0) / 12, climb: Math.max(0, ...f.map((a) => a.dp)) }; };
  const meter = (lb, score, txt) => <div className="card" style={{ marginBottom: 16 }}><div className="row" style={{ justifyContent: 'space-between' }}><h3>{lb}</h3><span className="big">{score === null ? '—' : Math.round(score)}<small style={{ fontSize: 18 }}>/100</small></span></div><div style={{ margin: '10px 0' }}><Bar pct={score || 0} col={score >= 70 ? 'var(--good)' : score >= 40 ? 'var(--mid)' : 'var(--bad)'} /></div><p className="note" style={{ margin: 0 }}>{txt}</p></div>;
  const g = d.ath.vo2Garmin;
  let body;
  if (sp === 'run') {
    const B = runRecords(acts, { today, year: yr === 'all' ? null : yr });
    const recs = RUN_DIST.filter(([k]) => B[k]).map(([k, lb]) => ({ d: +k, lb, t: B[k][0], date: B[k][1] }));
    const vd = recs.filter((r) => r.d >= 3).map((r) => ({ ...r, vd: vdot(r.d, r.t) })).sort((a, b) => b.vd - a.vd)[0];
    const F = d.ath.fit, vo2R = vd ? vd.vd : null, vo2 = F ? F.vo2 : vo2R, vma = vo2 ? vo2 / 3.5 : null;
    // Un record est « à fond » si sa vitesse atteint la part de VMA tenable sur cette distance.
    const need = (x) => (x <= 2 ? 0.92 : x <= 5 ? 0.88 : x <= 10 ? 0.84 : x <= 21.1 ? 0.78 : 0.72), maxi = (r) => !F || (r.d * 3600) / r.t >= need(r.d) * F.vma;
    const lowRec = F && vo2R && vo2R < F.vo2 * 0.9;
    const sh = recs.find((r) => r.d >= 1.5 && r.d <= 5 && maxi(r)), lg = [...recs].reverse().find((r) => r.d >= 10 && sh && r.d > sh.d * 1.9 && maxi(r));
    const kx = sh && lg ? Math.log(lg.t / sh.t) / Math.log(lg.d / sh.d) : null, end = kx ? Math.max(0, Math.min(100, ((1.12 - kx) / 0.09) * 100)) : null;
    const T = train('course'), zz = e.zonesV(), zs = e.zonesSrc(), rr = e.recentRef();
    const eq = F ? [[5, '5 km', 0.95], [10, '10 km', 0.9], [21.0975, 'Semi', 0.85], [42.195, 'Marathon', 0.8]].map(([k, l, f]) => [k, l, (k / (F.vma * f)) * 3600]) : vd ? [[5, '5 km'], [10, '10 km'], [21.0975, 'Semi'], [42.195, 'Marathon']].map(([k, l]) => [k, l, vd.t * (k / vd.d) ** 1.06]) : null;
    body = (<>
      <div className="kpis">
        {g && <Kpi label="VO2max Garmin" value={fr(g.v, 0)} sub={`mesurée par ta montre (${fdate(g.date, { day: 'numeric', month: 'short' })})`} src="Garmin" />}
        <Kpi label="VO2max estimée" value={vo2 ? fr(vo2, 1) : '—'} sub={F ? `d’après ${F.n} sorties récentes : vitesse et fréquence cardiaque (FC max ${F.hrmax}, FC repos ${F.restAssumed ? 'supposée ' : ''}${F.rest})` : vd ? <>d&apos;après ton {vd.lb} en {fmtT(vd.t)} ({fdate(vd.date, { month: 'short', year: 'numeric' })}){old(vd.date)}</> : 'pas assez de sorties avec cardio'} src="Estimation de l'app" />
        <Kpi label="Selon tes records" value={vo2R ? fr(vo2R, 1) : '—'} sub={vd ? (lowRec ? <b style={{ color: 'var(--bad)' }}>tes records de la période ne sont pas des efforts à fond : valeur sous-estimée</b> : <>{vd.lb} en {fmtT(vd.t)}{old(vd.date)}</>) : 'aucun record de 3 km ou plus'} src="Estimation de l'app" />
        <Kpi label="VMA estimée" value={vma ? fr(vma, 1) + ' km/h' : '—'} sub={vma ? pace(3600 / vma) : ''} src="Estimation de l'app" />
        <Kpi label="Volume moyen" value={`${fr(T.km)} km/sem`} sub={`${fr(T.n / 12, 1)} sorties par semaine sur 12 semaines · plus longue ${fr(T.long, 1)} km`} />
      </div>
      {meter('Score d’endurance', end, kx ? `Ton ralentissement quand la distance augmente, entre ton ${sh.lb} et ton ${lg.lb} (deux efforts à fond) : coefficient ${fr(kx, 3)}. 1,06 est la norme ; plus bas, tu tiens mieux la distance.` : 'Pas calculable sur cette période : il faut un effort à fond sur une distance courte (mile à 5 km) et un autre sur 10 km ou plus. Une course ou un test chronométré suffit.')}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 20 }}>
        <div><h2>Records {yr === 'all' ? 'depuis toujours' : 'en ' + yr}</h2>{recs.length ? <table><thead><tr><th>Distance</th><th className="n">Temps</th><th className="n">Allure</th><th className="n">Date</th></tr></thead><tbody>{recs.map((r) => <tr key={r.lb}><td>{r.lb}{!maxi(r) && <> <span className="pill na" title="Pas un effort à fond">facile</span></>}</td><td className="n"><b>{fmtT(r.t)}</b></td><td className="n">{pace(r.t / r.d)}</td><td className="n">{fdate(r.date, { day: 'numeric', month: 'short', year: 'numeric' })}</td></tr>)}</tbody></table> : <div className="empty">Aucun record sur cette période.</div>}<p className="note">Meilleurs efforts Strava, ou activités entières proches d&apos;une distance de référence.</p></div>
        <div><h2>Temps possibles</h2>{eq ? <><table><thead><tr><th>Distance</th><th className="n">Temps</th><th className="n">Allure</th></tr></thead><tbody>{eq.map(([k, l, t]) => <tr key={l}><td>{l}</td><td className="n">{fmtT(t)}</td><td className="n">{pace(t / k)}</td></tr>)}</tbody></table><p className="note">{F ? 'Avec un entraînement adapté : 95 % de la VMA sur 5 km, 90 % sur 10 km, 85 % au semi, 80 % au marathon.' : `Formule de Riegel à partir de ton ${vd.lb}.`}</p></> : <div className="empty">Pas assez de données.</div>}</div>
      </div>
      {zz && <><h2 style={{ marginTop: 24 }}>Tes allures d&apos;entraînement</h2><table><tbody>{['Récup', 'Endurance', 'Tempo', 'Seuil', 'VO2max', 'Vitesse'].map((n, i) => { const lo = zz[i - 1], hi = zz[i]; return <tr key={n}><td>Z{i + 1} · {n}</td><td className="n">{!lo ? `plus lent que ${pace(1000 / hi)}` : !hi ? `plus rapide que ${pace(1000 / lo)}` : `${pace(1000 / hi)} – ${pace(1000 / lo)}`}</td></tr>; })}</tbody></table>
        <p className="note">{zs === 'cardio' ? `Allures calculées à partir de ta VMA estimée (${fr(F.vma, 1)} km/h) : endurance 65–75 %, seuil 83–88 %, VMA 100 %.` : `Allures calculées à partir de ton record récent${rr ? ` (${fr(+rr.k, 1)} km en ${fmtT(rr.t)}, moins de 6 mois)` : ''}.`} Ce sont celles de ton plan.</p></>}
    </>);
  } else {
    const T = train('velo'), ftp = d.ath.ftp, kg = d.ath.kg;
    body = (<>
      <div className="kpis">
        <Kpi label="FTP" value={ftp ? Math.round(ftp) + ' W' : '—'} sub={ftp && kg ? fr(ftp / kg, 2) + ' W/kg' : 'renseigne ta FTP dans Strava ou intervals.icu'} src={ftp ? 'Strava / intervals.icu' : undefined} />
        {g && <Kpi label="VO2max Garmin" value={fr(g.v, 0)} sub={`(${fdate(g.date, { day: 'numeric', month: 'short' })})`} src="Garmin" />}
        <Kpi label="Volume moyen" value={`${fr(T.km)} km/sem`} sub={`${fr(T.h, 1)} h/sem · ${fr(T.dp)} m D+/sem`} />
        <Kpi label="Plus longue sortie (12 sem.)" value={`${fr(T.long)} km`} sub={`plus gros D+ : ${fr(T.climb)} m`} />
      </div>
      <p className="note">Les records de puissance (5 s à 1 h) ne sont pas encore disponibles : l&apos;API Strava ne les fournit pas directement. Ils viendront avec les courbes de puissance d&apos;intervals.icu.</p>
      {d.ath.pz && <><h2 style={{ marginTop: 24 }}>Tes zones de puissance</h2><table><tbody>{d.ath.pz.map((z, i) => <tr key={i}><td>Z{i + 1} · {['Récup', 'Endurance', 'Tempo', 'Seuil', 'VO2max', 'Anaérobie', 'Neuromusculaire'][i] || ''}</td><td className="n">{z.max > 0 ? `${z.min} – ${z.max} W` : `${z.min} W et plus`}</td></tr>)}</tbody></table></>}
    </>);
  }
  return (<>
    <div className="head"><div><h1>Mes stats</h1><p>Records, indicateurs de la montre et estimations, par sport.</p></div></div>
    <div className="filters">
      <label>Sport<select value={sp} onChange={(ev) => setSp(ev.target.value)}><option value="run">Course à pied</option><option value="bike">Vélo</option></select></label>
      {sp === 'run' && <label>Période des records<select value={yr} onChange={(ev) => setYr(ev.target.value)}>{[0, 1, 2].map((i) => <option key={i} value={String(y0 - i)}>{i ? y0 - i : `Cette année (${y0})`}</option>)}<option value="all">Depuis toujours (14 mois chargés)</option></select></label>}
    </div>
    {body}
    <details className="fold" style={{ marginTop: 20 }}><summary className="sum2"><h3>Comment ces chiffres sont calculés</h3></summary><div className="in"><ul>
      <li><b>VO2max Garmin</b> : la valeur calculée par ta montre, transmise par intervals.icu. C&apos;est la référence quand elle existe.</li>
      <li><b>VO2max estimée</b> : par la réserve cardiaque. Sur tes sorties des 8 dernières semaines, la vitesse donne l&apos;oxygène consommé (équation de l&apos;ACSM) et le cardio la part de ton maximum utilisée ; on garde la médiane. La FC au repos vient de Garmin si elle est connectée, sinon elle est supposée à 50 bpm. <b>VMA</b> ≈ VO2max ÷ 3,5.</li><li><b>Selon tes records</b> : méthode VDOT de Jack Daniels sur ton meilleur record de 3 km ou plus de la période. Sous-estimée si tes records ne sont pas des efforts à fond.</li>
      <li><b>Score d&apos;endurance</b> : ralentissement entre une distance courte et une longue (formule de Riegel).</li></ul></div></details>
  </>);
}
