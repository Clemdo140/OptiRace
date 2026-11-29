'use client';
import { useState } from 'react';
import { Modal } from './ui';
import { DAYS, iso, add, dt, fr, fmtD } from '@/lib/engine';

export default function SessionForm({ session, day, mon, today, onSave, onClose }) {
  const s = session;
  const [f, setF] = useState({ sport: s?.sport || 'course', type: s ? (['q', 'long', 'renfo'].includes(s.type) ? s.type : 'ef') : 'ef', date: s?.date || day, km: s?.km || '', min: s?.min || 45, title: s?.title || '', detail: s?.detail || '', locked: '1' });
  const [err, setErr] = useState('');
  const up = (k) => (e) => setF({ ...f, [k]: e.target.value });
  function submit(e) {
    e.preventDefault(); const km = parseFloat(f.km) || 0, min = parseInt(f.min) || 0;
    if (!min) { setErr('Indique une durée.'); return; }
    const tl = { ef: f.sport === 'velo' ? 'Sortie facile' : 'Footing', long: 'Sortie longue', q: 'Séance de qualité', rec: 'Récupération', renfo: 'Renfo / gainage' }[f.type];
    onSave({ sport: f.sport, type: f.type === 'rec' ? 'ef' : f.type, hard: f.type === 'q' ? 2 : f.type === 'long' ? 1 : 0, km, min, date: f.date, title: f.title.trim() || `${tl}${km ? ' ' + fr(km) + ' km' : ' ' + fmtD(min)}`, detail: f.detail.trim() || tl, locked: f.locked === '1', src: 'user' });
  }
  return (
    <Modal open onClose={onClose} label="Séance">
      <form onSubmit={submit} noValidate>
        <h2>{s ? 'Modifier la séance' : 'Nouvelle séance'}</h2>
        <div className="f2"><label>Sport<select value={f.sport} onChange={(e) => setF({ ...f, sport: e.target.value, type: e.target.value === 'renfo' ? 'renfo' : f.type })}><option value="course">Course à pied</option><option value="velo">Vélo</option><option value="renfo">Renfo / gainage</option></select></label>
          <label>Type<select value={f.type} onChange={up('type')}><option value="ef">Footing / endurance</option><option value="long">Sortie longue</option><option value="q">Qualité (seuil, VMA, côtes…)</option><option value="rec">Récupération</option><option value="renfo">Renfo</option></select></label></div>
        <div className="f3"><label>Jour<select value={f.date} onChange={up('date')}>{DAYS.map((n, i) => { const d = iso(add(dt(mon), i)); return d >= today ? <option key={d} value={d}>{n} {dt(d).getDate()}</option> : null; })}</select></label>
          <label>Distance (km)<input type="number" min="0" step="0.5" value={f.km} onChange={up('km')} /></label>
          <label>Durée (min)<input type="number" min="5" step="5" value={f.min} onChange={up('min')} /></label></div>
        <label>Titre<input maxLength={60} value={f.title} onChange={up('title')} /></label>
        <label>Contenu<textarea rows={3} maxLength={400} value={f.detail} onChange={up('detail')} /></label>
        <label>Cadenas<select value={f.locked} onChange={up('locked')}><option value="1">Fermé : l'app ne touche pas à cette séance</option><option value="0">Ouvert : l'app peut l'ajuster si besoin</option></select></label>
        <p className="note" style={{ margin: 0 }}>Les séances ouvertes de la semaine sont recalculées autour de celle-ci.</p>
        <p className="err">{err}</p>
        <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" onClick={onClose}>Annuler</button><button className="pri" type="submit">Enregistrer</button></div>
      </form>
    </Modal>
  );
}
