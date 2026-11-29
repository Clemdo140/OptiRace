'use client';
import { useEffect, useState } from 'react';
import { useData } from '@/components/DataProvider';

const ERR = { strava_session: 'La connexion Strava a expiré, recommence.', strava_refus: 'Tu as refusé l’accès Strava.', strava_deja_relie: 'Ce compte Strava est déjà relié à un autre utilisateur de l’app.', google_session: 'La connexion Google a expiré, recommence.', google_refus: 'Tu as refusé l’accès Google.', google_sans_refresh: 'Google n’a pas donné d’accès durable : retire l’app dans ton compte Google (Sécurité → Accès tiers) puis reconnecte.' };

export default function Connexions() {
  const d = useData(); const [msg, setMsg] = useState(''), [icu, setIcu] = useState({ athleteId: '', apiKey: '' }), [busy, setBusy] = useState('');
  useEffect(() => { const q = new URLSearchParams(location.search); if (q.get('ok')) setMsg(`Connexion ${q.get('ok')} réussie.`); if (q.get('erreur')) setMsg(ERR[q.get('erreur')] || decodeURIComponent(q.get('erreur'))); }, []);
  if (!d.ready) return <p className="note">Chargement…</p>;
  const c = (p) => d.conns.find((x) => x.provider === p);
  const when = (x) => x?.last_sync ? new Date(x.last_sync).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'jamais';
  const pill = (x) => !x ? <span className="pill na">Non connecté</span> : x.status === 'ok' ? <span className="pill ok">Connecté</span> : x.status === 'needs_reauth' ? <span className="pill ko">À reconnecter</span> : <span className="pill mid">Erreur de synchro</span>;
  async function off(p) { setBusy(p); await fetch('/api/disconnect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: p }) }); await d.reload(); setBusy(''); d.say('Déconnecté.'); }
  async function linkIcu(ev) { ev.preventDefault(); setBusy('intervals'); const r = await fetch('/api/intervals/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(icu) }); const j = await r.json(); setBusy(''); if (!r.ok) setMsg(j.error); else { setMsg(`intervals.icu relié (${j.name || 'compte'}).`); setIcu({ athleteId: '', apiKey: '' }); d.reload(); } }
  const S = c('strava'), I = c('intervals'), G = c('google');
  const card = (title, x, children) => <div className="card"><div className="row" style={{ justifyContent: 'space-between' }}><h3>{title}</h3>{pill(x)}</div>{children}</div>;
  return (<>
    <div className="head"><div><h1>Connexions</h1><p>Tes comptes sont reliés directement à l&apos;app. Les données se mettent à jour à chaque ouverture de l&apos;app, régulièrement en arrière-plan, et tout de suite après une activité Strava.</p></div></div>
    {msg && <div className="banner">{msg}</div>}
    <div className="cards">
      {card('Garmin (via intervals.icu)', I, <>
        {I ? <><p>Compte : <b>{I.meta?.name || I.external_id}</b></p><p className="note">Dernière synchro : {when(I)}. Activités de la montre, VFC, sommeil, FC au repos, VO2max.</p><div className="row"><button onClick={() => d.sync(['intervals']).then(() => d.say('Garmin à jour.'))}>Synchroniser</button><button onClick={() => off('intervals')} disabled={busy === 'intervals'}>Déconnecter</button></div></> :
          <form onSubmit={linkIcu} style={{ padding: 0, gap: 10, background: 'none' }}>
            <p className="note" style={{ margin: 0 }}>1. Crée un compte gratuit sur intervals.icu et relie ta montre Garmin (Settings → Connections → Garmin). 2. En bas de Settings, copie ton <b>Athlete ID</b> (i123456) et ta <b>clé d&apos;API</b>.</p>
            <label>Athlete ID<input value={icu.athleteId} onChange={(e) => setIcu({ ...icu, athleteId: e.target.value })} placeholder="i123456" /></label>
            <label>Clé d&apos;API<input type="password" value={icu.apiKey} onChange={(e) => setIcu({ ...icu, apiKey: e.target.value })} autoComplete="off" /></label>
            <button className="pri" disabled={busy === 'intervals'}>{busy === 'intervals' ? 'Vérification…' : 'Relier intervals.icu'}</button></form>}
      </>)}
      {card('Strava', S, <>
        {S ? <><p>Compte : <b>{S.meta?.name || S.external_id}</b>{S.meta?.city ? ' · ' + S.meta.city : ''}</p><p className="note">Dernière synchro : {when(S)}. Si ce n&apos;est pas ton nom, déconnecte puis reconnecte-toi avec ton compte.</p><div className="row"><button onClick={() => d.sync(['strava']).then(() => d.say('Strava à jour.'))}>Synchroniser</button><button onClick={() => off('strava')} disabled={busy === 'strava'}>Déconnecter</button></div></> :
          <><p className="note">Activités, meilleurs efforts, FTP et zones. Optionnel si ta montre passe par intervals.icu.</p><a className="btn pri" href="/api/strava/connect" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Se connecter avec Strava</a></>}
      </>)}
      {card('Google Agenda', G, <>
        {G ? <><p>Compte : <b>{G.meta?.email}</b></p><p className="note">Dernière synchro : {when(G)}. Les séances de cette semaine et de la suivante sont écrites dans ton agenda principal, dans tes créneaux libres. Calendriers à prendre en compte : Planning → Réglages.</p><div className="row"><button onClick={() => d.sync(['google']).then(() => d.say('Agenda à jour.'))}>Synchroniser</button><button onClick={() => off('google')} disabled={busy === 'google'}>Déconnecter</button></div></> :
          <><p className="note">L&apos;app lit tes créneaux occupés et y place tes séances.</p><a className="btn pri" href="/api/google/connect" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Connecter Google Agenda</a></>}
      </>)}
    </div>
  </>);
}
