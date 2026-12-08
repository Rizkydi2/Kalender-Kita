import React from 'react';
import { plus, iso } from './cpm.js';

export const ZOOM = {
  day: { px: 36, label: 'Hari' },
  week: { px: 16, label: 'Minggu' },
  month: { px: 6, label: 'Bulan' },
};
const DAY = 864e5;

// Timeline sederhana: bar memperlihatkan rentang tanggal setiap aktivitas.
export function Gantt({ calc, zoom, onEdit }) {
  const { px } = ZOOM[zoom];
  const origin = iso(new Date(calc.base));
  const dayAt = (n) => plus(origin, n);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const today = Math.round((now.getTime() - calc.base) / DAY);
  const lo = today < 0 && today >= -30 ? today : 0;
  const hi = Math.max(calc.project, today >= 0 && today <= calc.project + 30 ? today + 1 : 0) + 2;
  const days = hi - lo;
  const dow = (dayAt(lo).getDay() + 6) % 7;
  const firstMonday = (7 - dow) % 7;
  const step = zoom === 'day' ? 1 : 7;
  const gridX = zoom === 'day' ? 0 : firstMonday * px;
  const months = [];
  for (let n = lo; n < hi;) {
    const d = dayAt(n);
    const remaining = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1;
    const next = Math.min(hi, n + remaining);
    months.push({ left: (n - lo) * px, width: (next - n) * px, label: d.toLocaleDateString('id-ID', { month: 'short', year: 'numeric' }) });
    n = next;
  }
  const ticks = [];
  if (zoom !== 'month') for (let n = lo; n < hi; n++) {
    const d = dayAt(n);
    if (zoom === 'week' && d.getDay() !== 1) continue;
    ticks.push({ n, left: (n - lo) * px, label: d.getDate(), weekend: zoom === 'day' && [0, 6].includes(d.getDay()) });
  }
  const todayLeft = (today - lo) * px + px / 2;
  const showToday = today >= lo && today < hi;
  const style = { '--px': `${px}px`, '--grid': `${px * step}px`, '--grid-x': `${gridX}px`, '--days': days };
  return (
    <div className="gantt-scroll">
      <div className="gantt" style={style} role="table" aria-label="Timeline aktivitas">
        <div className="g-head" role="row">
          <div className="g-corner" role="columnheader">Aktivitas</div>
          <div className="g-time" style={{ width: days * px }}>
            <div className="g-months">{months.map((m) => <span key={m.left} style={{ left: m.left, width: m.width }}>{m.label}</span>)}</div>
            <div className="g-ticks">{ticks.map((t) => <span key={t.n} className={t.weekend ? 'weekend' : ''} style={{ left: t.left, width: px * step }}>{t.label}</span>)}</div>
            {showToday && <i className="g-today-pill" style={{ left: todayLeft }}>Hari ini</i>}
          </div>
        </div>
        {calc.rows.map((a, i) => {
          const from = plus(origin, a.es);
          const to = plus(origin, a.ef - 1);
          const range = `${from.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })} – ${to.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}`;
          return (
            <div className="g-row" role="row" key={a.id}>
              <button className="g-label" role="rowheader" onClick={() => onEdit(a.id)} title={`Edit ${a.name}`}><b>{a.id}</b><span>{a.name}</span></button>
              <div className="g-lane" style={{ width: days * px }}>
                <div className="g-bar" style={{ left: (a.es - lo) * px, width: a.duration * px, '--i': i }} title={`${a.name} · ${range} · ${a.duration} hari`} />
                {a.milestone && <i className="g-milestone" style={{ left: (a.ef - 1 - lo) * px + px / 2 }} title={`Milestone: ${a.name}`} />}
                {showToday && <i className="g-today" style={{ left: todayLeft }} />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
