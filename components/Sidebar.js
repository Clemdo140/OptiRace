'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useData } from './DataProvider';
import { fmtT, fr } from '@/lib/engine';

const I = {
  home: <path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z" />,
  plan: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  comp: <><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M8 12h8M8 15h5" /></>,
  an: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  st: <><path d="M12 3v3M5.6 5.6l2.1 2.1M3 12h3M18 12h3M16.3 7.7l2.1-2.1" /><circle cx="12" cy="14" r="6" /><path d="M12 14l3-3" /></>,
  cx: <><path d="M9 7V3M15 7V3M7 7h10v4a5 5 0 0 1-10 0z" /><path d="M12 16v5" /></>,
  bi: <><path d="M4 17a8 8 0 0 1 16 0" /><path d="M12 17l4-5" /><path d="M4 21h16" /></>,
};
const NAV = [['/', 'Accueil', 'home'], ['/planning', 'Planning', 'plan'], ['/competitions', 'Compétitions', 'comp'], ['/analyse', 'Analyse', 'an'], ['/stats', 'Mes stats', 'st'], ['/connexions', 'Connexions', 'cx'], ['/bilan', 'Bilan de ma jauge', 'bi']];

export default function Sidebar() {
  const path = usePathname(), d = useData();
  const last = (d.conns || []).map((c) => c.last_sync).filter(Boolean).sort().pop();
  const pr = d.ath?.pr || {};
  return (
    <aside className="side">
      <div className="brand"><svg width="30" height="30" viewBox="0 0 30 30"><path d="M4 22a11 11 0 0 1 22 0" fill="none" stroke="#ff5a1f" strokeWidth="4" strokeLinecap="round" /><path d="M15 22l6-8" stroke="#fff" strokeWidth="3" strokeLinecap="round" /></svg><span className="bt">Jauge de course</span></div>
      <nav>
        {NAV.map(([href, label, ic]) => (
          <Link key={href} href={href} title={label} aria-current={path === href ? 'page' : undefined}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{I[ic]}</svg><span>{label}</span>
          </Link>
        ))}
      </nav>
      <div className="sbox">
        <span id="src">{d.conns?.length ? (last ? <>Mis à jour à <b>{new Date(last).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</b></> : 'Pas encore synchronisé') : 'Aucune source connectée'}</span>
        <button className="ghost" id="refresh" disabled={d.syncing} onClick={() => d.sync().then(() => d.say('Données à jour.'))} title="Actualiser"><span className="rt">{d.syncing ? 'Actualisation…' : 'Actualiser'}</span></button>
      </div>
      {d.ready && <div className="sbox ath">
        <span>FTP vélo</span><span className="num">{d.ath.ftp ? `${Math.round(d.ath.ftp)} W${d.ath.kg ? ' · ' + fr(d.ath.ftp / d.ath.kg, 2) + ' W/kg' : ''}` : '—'}</span>
        <span>Records course (tous temps)</span>
        <span>{[['5', '5 km'], ['10', '10 km'], ['21.0975', 'Semi']].filter(([k]) => pr[k]).map(([k, l]) => <span key={k}>{l} <b>{fmtT(pr[k][0])}</b> </span>)}{!Object.keys(pr).length && '—'}</span>
        {d.ath.vo2Garmin && <><span>VO2max Garmin</span><span className="num">{fr(d.ath.vo2Garmin.v, 0)}</span></>}
      </div>}
      <form action="/auth/signout" method="post" style={{ marginTop: 'auto' }}><button className="ghost" style={{ width: '100%' }}><span className="rt">Se déconnecter</span></button></form>
    </aside>
  );
}
