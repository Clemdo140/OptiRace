'use client';
import { useState } from 'react';
import { Modal } from './ui';
import { useData } from './DataProvider';

const PRESETS = { course: [['5', '5 km'], ['10', '10 km'], ['21.1', 'Semi-marathon'], ['42.195', 'Marathon']], velo: [['80', '80 km'], ['100', '100 km'], ['120', '120 km'], ['160', '160 km']], trail: [['15', '15 km'], ['25', '25 km'], ['45', '45 km'], ['80', '80 km']] };
const DP = [0, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 2500, 3000, 4000, 5000];

export default function CompForm({ comp, onClose }) {
  const d = useData(), today = d.engine.TODAY;
  const [f, setF] = useState(() => comp ? { ...comp, hasT: !!(comp.th || comp.tm || comp.ts) } : { name: '', sport: 'course', date: '', km: '', dp: 0, prio: 'A', th: 1, tm: 0, ts: 0, hasT: false, jauge: 70, out: 'auto', note: '' });
  const [err, setErr] = useState(''), [arm, setArm] = useState(false), [busy, setBusy] = useState(false);
  const up = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const preset = PRESETS[f.sport].find(([v]) => Math.abs(+v - +f.km) < 0.05)?.[0] || '';
  async function submit(e) {
    e.preventDefault();
    if (!f.name.trim() || !f.date || !(+f.km > 0)) { setErr('Nom, date et distance sont obligatoires.'); return; }
    setBusy(true);
    try {
      await d.saveComp({ id: comp?.id, name: f.name.trim().slice(0, 80), sport: f.sport, date: f.date, km: +f.km, dp: +f.dp, prio: f.prio, th: f.hasT ? +f.th : 0, tm: f.hasT ? +f.tm : 0, ts: f.hasT ? +f.ts : 0, jauge: +f.jauge, out: f.out, note: (f.note || '').slice(0, 300) });
      d.say('Compétition enregistrée : plan mis à jour.'); onClose();
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  }
  async function del() { if (!arm) { setArm(true); setTimeout(() => setArm(false), 4000); return; } await d.delComp(comp.id); onClose(); }
  return (
    <Modal open onClose={onClose} label="Compétition">
      <form onSubmit={submit} noValidate>
        <h2>{comp ? 'Modifier la compétition' : 'Nouvelle compétition'}</h2>
        <label>Nom<input value={f.name} onChange={up('name')} maxLength={80} placeholder="Ex. Semi de Paris" autoFocus /></label>
        <div className="f2"><label>Discipline<select value={f.sport} onChange={up('sport')}><option value="course">Course à pied</option><option value="velo">Vélo route</option><option value="trail">Trail</option></select></label>
          <label>Date<input type="date" value={f.date} onChange={up('date')} /></label></div>
        <div className="f2"><label>Distance<select value={preset} onChange={(e) => e.target.value && setF({ ...f, km: e.target.value })}><option value="">Autre</option>{PRESETS[f.sport].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
          <label>Distance (km)<input type="number" min="1" step="0.1" inputMode="decimal" value={f.km} onChange={up('km')} /></label></div>
        <div className="f2"><label>Dénivelé +<select value={DP.reduce((b, v) => (Math.abs(v - f.dp) < Math.abs(b - f.dp) ? v : b), 0)} onChange={up('dp')}>{DP.map((v) => <option key={v} value={v}>{v ? `${v} m` : 'Plat (0 m)'}</option>)}</select></label>
          <label>Priorité<select value={f.prio} onChange={up('prio')}><option value="A">A : objectif principal</option><option value="B">B : course importante</option><option value="C">C : course de préparation</option></select></label></div>
        <label>Objectif de temps<select value={f.hasT ? '1' : '0'} onChange={(e) => setF({ ...f, hasT: e.target.value === '1' })}><option value="0">Juste finir</option><option value="1">Un temps précis</option></select></label>
        {f.hasT && <div className="f3"><label>Heures<select value={f.th} onChange={up('th')}>{[...Array(25)].map((_, i) => <option key={i} value={i}>{i} h</option>)}</select></label>
          <label>Minutes<select value={f.tm} onChange={up('tm')}>{[...Array(60)].map((_, i) => <option key={i} value={i}>{String(i).padStart(2, '0')} min</option>)}</select></label>
          <label>Secondes<select value={f.ts} onChange={up('ts')}>{[...Array(12)].map((_, i) => <option key={i} value={i * 5}>{String(i * 5).padStart(2, '0')} s</option>)}</select></label></div>}
        <label>Ta jauge de réussite<select value={f.jauge} onChange={up('jauge')}>{[...Array(21)].map((_, i) => <option key={i} value={i * 5}>{i * 5} %{i === 0 ? ' : aucune chance' : i === 10 ? ' : pile ou face' : i === 20 ? ' : certain' : ''}</option>)}</select></label>
        {f.date && f.date < today && <label>Résultat<select value={f.out} onChange={up('out')}><option value="auto">Automatique (activité du jour)</option><option value="ok">Objectif réussi</option><option value="ko">Objectif raté</option></select></label>}
        <label>Notes<textarea rows={2} maxLength={300} value={f.note || ''} onChange={up('note')} placeholder="Parcours, météo prévue, sensations…" /></label>
        <p className="err">{err}</p>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          {comp ? <button type="button" onClick={del} style={{ color: 'var(--bad)' }}>{arm ? 'Confirmer la suppression' : 'Supprimer'}</button> : <span />}
          <span className="row"><button type="button" onClick={onClose}>Annuler</button><button className="pri" type="submit" disabled={busy}>Enregistrer</button></span>
        </div>
      </form>
    </Modal>
  );
}
