'use client';
import { useEffect, useRef } from 'react';
import { fdate } from '@/lib/engine';

export function Gauge({ user, model, now }) {
  const cx = 160, cy = 168, r = 128, pt = (v, rr) => { const t = Math.PI * (1 - v / 100); return [cx + rr * Math.cos(t), cy - rr * Math.sin(t)]; };
  const arc = (a, b, col) => { const [x1, y1] = pt(a, r), [x2, y2] = pt(b, r); return <path d={`M${x1.toFixed(1)} ${y1.toFixed(1)}A${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`} stroke={col} strokeWidth="20" fill="none" />; };
  const [ux, uy] = pt(user, r + 12), [ui, uj] = pt(user, r - 34);
  return (
    <svg viewBox="-24 -14 368 214" role="img" aria-label={`Jauge calculée ${model} %, ta jauge ${user} %`}>
      {arc(0, 40, '#e2452c')}{arc(40, 70, '#e0a020')}{arc(70, 100, '#2f9e5c')}
      {[0, 25, 50, 75, 100].map((v) => { const [x, y] = pt(v, r + 26); return <text key={v} x={x.toFixed(1)} y={(y + 5).toFixed(1)} textAnchor="middle" fontSize="13" fill="#9aa1a9">{v}</text>; })}
      <line x1={ui} y1={uj} x2={ux} y2={uy} stroke="#f4f2ee" strokeWidth="4" strokeDasharray="6 4" strokeLinecap="round" />
      <g style={{ transformOrigin: `${cx}px ${cy}px`, transform: `rotate(${-90 + model * 1.8}deg)`, transition: 'transform .9s cubic-bezier(.3,1.4,.5,1)' }}><path d={`M${cx - 6} ${cy}L${cx} ${cy - r + 18}L${cx + 6} ${cy}Z`} fill="#ff5a1f" /></g>
      <circle cx={cx} cy={cy} r="11" fill="#ff5a1f" stroke="#1b1f24" strokeWidth="4" />
      <text x={cx} y={cy - 44} textAnchor="middle" fontFamily="'Barlow Condensed', Barlow, system-ui, sans-serif" fontWeight="800" fontSize="54" fill="#fff">{model}%</text>
      <text x={cx} y={cy - 24} textAnchor="middle" fontSize="13" fill="#c9ced4">{now !== model ? `aujourd’hui ${now} %` : 'calculée'}</text>
    </svg>
  );
}

export function Verdict({ j, m }) {
  const d = j - m;
  if (Math.abs(d) <= 10) return <><b>Ta jauge est cohérente</b> avec tes données (écart {d > 0 ? '+' : ''}{d} pts).</>;
  return d > 0 ? <><b>Ta jauge est optimiste</b> : tu dis {j} %, tes données disent plutôt {m} %.</> : <><b>Tu te sous-estimes</b> : tu dis {j} %, tes données disent plutôt {m} %.</>;
}

export const sCol = (s) => (s.sport === 'velo' ? 'var(--bike)' : s.sport === 'renfo' ? 'var(--str)' : 'var(--run)');
export const Lock = ({ open }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><rect x="5" y="11" width="14" height="10" rx="2" /><path d={open ? 'M8 11V8a4 4 0 0 1 7.5-2' : 'M8 11V8a4 4 0 0 1 8 0v3'} /></svg>
);
export const Kpi = ({ label, value, sub, src, children }) => (
  <div className="kpi"><small>{label}</small><span className="num">{value}</span>{children}{sub && <small>{sub}</small>}{src && <small style={{ marginTop: 4 }}><span className={'pill ' + (src.startsWith('Strava') || src.startsWith('Garmin') ? 'ok' : 'na')} style={{ fontSize: 11 }}>{src}</span></small>}</div>
);
export const Bar = ({ pct, col, proj }) => (
  <div className="track">{proj !== undefined && <div className="p" style={{ width: `${Math.round(proj)}%` }} />}<div className="t" style={{ width: `${Math.round(pct)}%`, background: col }} /></div>
);
export const scoreCol = (s) => (s >= 0.7 ? 'var(--good)' : s >= 0.4 ? 'var(--mid)' : 'var(--bad)');

export function Modal({ open, onClose, children, label }) {
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); addEventListener('keydown', k); return () => removeEventListener('keydown', k); }, [onClose]);
  if (!open) return null;
  return <div className="modal on" role="dialog" aria-modal="true" aria-label={label} onClick={(e) => e.target === e.currentTarget && onClose()}>{children}</div>;
}

export function FormChart({ series }) {
  const ref = useRef(null);
  useEffect(() => {
    const s = ref.current; if (!s || !series.length) return;
    const draw = () => {
      const W = s.clientWidth, H = s.clientHeight; if (!W) return;
      const pl = 34, pb = 24, vals = series.flatMap((x) => [x.ctl, x.atl, x.tsb]), mx = Math.max(10, ...vals), mn = Math.min(0, ...vals);
      const X = (i) => pl + (i * (W - pl - 6)) / (series.length - 1), Y = (v) => 6 + ((mx - v) / (mx - mn)) * (H - pb - 6);
      const line = (k, c, w) => `<polyline fill="none" stroke="${c}" stroke-width="${w}" points="${series.map((p, i) => X(i).toFixed(1) + ',' + Y(p[k]).toFixed(1)).join(' ')}"/>`;
      const ticks = [...new Set([mn, 0, mx / 2, mx].map(Math.round))].map((v) => `<text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="currentColor" opacity=".6">${v}</text><line x1="${pl}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" opacity="${v === 0 ? 0.35 : 0.1}"/>`).join('');
      const xl = [0, Math.floor(series.length / 2), series.length - 1].map((i) => `<text x="${X(i)}" y="${H - 6}" text-anchor="${i ? (i === series.length - 1 ? 'end' : 'middle') : 'start'}" font-size="12" fill="currentColor" opacity=".6">${fdate(series[i].d, { day: 'numeric', month: 'short' })}</text>`).join('');
      s.innerHTML = ticks + xl + line('tsb', '#2f9e5c', 2) + line('ctl', '#2f6fe0', 3) + line('atl', '#ff5a1f', 2);
    };
    const ro = new ResizeObserver(draw); ro.observe(s); return () => ro.disconnect();
  }, [series]);
  return <div className="fig"><svg ref={ref} /></div>;
}
