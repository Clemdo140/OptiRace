'use client';
import { useState } from 'react';
import { useData } from '@/components/DataProvider';
import { fr, fmtT, fdate } from '@/lib/engine';

export default function Bilan() {
  const d = useData(); const [fs, setFs] = useState('all');
  if (!d.ready) return <p className="note">Chargement…</p>;
  const e = d.engine, past = d.comps.filter((c) => c.date < e.TODAY && (fs === 'all' || c.sport === fs)).sort((a, b) => (a.date < b.date ? 1 : -1));
  let bu = 0, bm = 0, n = 0, right = 0;
  const rows = past.map((c) => { const r = e.analyze(c), o = e.outcome(c); let vd = ''; if (o) { n++; bu += (c.jauge / 100 - o.o) ** 2; bm += (r.model / 100 - o.o) ** 2; const ok = (c.jauge >= 50) === (o.o === 1); if (ok) right++; vd = ok ? 'Vu juste' : c.jauge >= 50 ? 'Trop optimiste' : 'Trop prudente'; } return { c, r, o, vd }; });
  return (<>
    <div className="head"><div><h1>Ta jauge est-elle fiable ?</h1><p>Pour chaque course passée : ta jauge, celle calculée avec tes entraînements d&apos;avant la course, et le résultat réel.</p></div></div>
    <div className="filters"><label>Discipline<select value={fs} onChange={(ev) => setFs(ev.target.value)}><option value="all">Toutes</option><option value="velo">Vélo route</option><option value="course">Course à pied</option><option value="trail">Trail</option></select></label></div>
    {!past.length ? <div className="empty">Aucune compétition passée pour ces filtres. Ajoute tes courses passées avec la jauge que tu leur aurais donnée avant.</div> : <>
      {n > 0 && <><div className="kpis"><div className="kpi"><small>Ta jauge a vu juste</small><span className="num">{right} / {n}</span></div><div className="kpi"><small>Ton erreur (Brier)</small><span className="num">{fr(bu / n, 2)}</span></div><div className="kpi"><small>Erreur jauge calculée</small><span className="num">{fr(bm / n, 2)}</span></div></div>
        <p className="note">Brier : 0 = parfait, 0,25 = pile ou face. {n < 5 ? 'Il faut au moins 5 courses pour conclure.' : bu < bm ? 'Ton instinct bat le calcul.' : 'Le calcul est plus fiable que ton instinct.'}</p></>}
      <div className="scroll"><table className="stack"><thead><tr><th>Date</th><th>Compétition</th><th className="n">Ta jauge</th><th className="n">Calculée</th><th>Résultat</th><th>Verdict</th></tr></thead><tbody>
        {rows.map(({ c, r, o, vd }) => <tr key={c.id}><td data-l="Date">{fdate(c.date)}</td><td data-l="Compétition">{c.name}</td><td data-l="Ta jauge" className="n">{+c.jauge} %</td><td data-l="Calculée" className="n">{r.model} %</td>
          <td data-l="Résultat">{o ? <><span className={'pill ' + (o.o ? 'ok' : 'ko')}>{o.o ? 'Réussi' : 'Raté'}</span> <span className="note">{o.src === 'Strava' ? 'activité' : 'saisi'}{o.t ? ' · ' + fmtT(o.t) : ''}</span></> : <span className="pill na">Inconnu</span>}</td><td data-l="Verdict">{vd}</td></tr>)}
      </tbody></table></div></>}
  </>);
}
