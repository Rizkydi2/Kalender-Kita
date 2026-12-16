import { date, iso } from './cpm.js';

export const LIMIT = { name: 50, description: 100, resource: 20 };
const validDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(date(s)) === s;

function cleanItem(a) {
  if (!a || typeof a.id !== 'string' || !a.id.trim() || !validDate(a.start)) return null;
  const duration = Math.round(Number(a.duration));
  if (!(duration >= 1) || duration > 3650) return null;
  return {
    id: a.id.trim().slice(0, 12),
    name: String(a.name || a.id).slice(0, LIMIT.name),
    description: String(a.description || '').slice(0, LIMIT.description),
    resource: String(a.resource || '—').slice(0, LIMIT.resource),
    start: a.start,
    duration,
    milestone: a.milestone === true,
    completed: a.completed === true,
    deps: Array.isArray(a.deps) ? a.deps.filter((d) => typeof d === 'string') : [],
  };
}

// Menerima array project atau { projects }; hasil null berarti data tidak valid. Data lama dinormalisasi ke enam komponen jadwal.
export function sanitizeProjects(raw) {
  const list = Array.isArray(raw) ? raw : raw?.projects;
  if (!Array.isArray(list)) return null;
  const used = new Set();
  const out = [];
  for (const p of list) {
    if (!p || typeof p.name !== 'string' || !p.name.trim()) return null;
    const items = [];
    const ids = new Set();
    for (const r of Array.isArray(p.items) ? p.items : []) {
      const it = cleanItem(r);
      if (!it || ids.has(it.id)) return null;
      ids.add(it.id);
      items.push(it);
    }
    items.forEach((it) => (it.deps = [...new Set(it.deps)].filter((d) => ids.has(d) && d !== it.id)));
    const id = typeof p.id === 'string' && p.id && !used.has(p.id) ? p.id : `p${Date.now()}${out.length}`;
    used.add(id);
    out.push({ id, name: p.name.trim().slice(0, 60), client: String(p.client || 'Personal project').slice(0, 60), items });
  }
  return out;
}

// Sel yang diawali = + - @ diberi tanda kutip agar Excel tidak menjalankannya sebagai rumus.
export const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const toCsv = (rows) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n');
