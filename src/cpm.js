const DAY = 864e5;
export const date = (s) => new Date(`${s}T00:00:00`);
export const plus = (s, n) => {
  const d = date(s);
  d.setDate(d.getDate() + n);
  return d;
};
export const iso = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Menghitung tanggal mulai dan selesai dengan mempertimbangkan tanggal awal serta dependency.
export function calculate(items) {
  if (!items.length) return { project: 0, base: 0, rows: [] };
  const map = Object.fromEntries(items.map((item) => [item.id, item]));
  const base = Math.min(...items.map((item) => date(item.start).getTime()));
  const memo = {};
  const visiting = new Set();
  function schedule(id) {
    if (memo[id]) return memo[id];
    const item = map[id];
    if (visiting.has(id)) {
      const offset = Math.max(0, Math.round((date(item.start).getTime() - base) / DAY));
      return { es: offset, ef: offset + item.duration };
    }
    visiting.add(id);
    const offset = Math.max(0, Math.round((date(item.start).getTime() - base) / DAY));
    const predecessors = (item.deps || []).filter((dep) => map[dep] && dep !== id);
    const es = Math.max(offset, ...predecessors.map((dep) => schedule(dep).ef));
    visiting.delete(id);
    return (memo[id] = { es, ef: es + item.duration });
  }
  items.forEach((item) => schedule(item.id));
  const project = Math.max(...Object.values(memo).map((v) => v.ef));
  return {
    project,
    base,
    rows: items.map((item) => ({ ...item, ...memo[item.id] })),
  };
}

export function descendants(items, id) {
  const out = new Set();
  const walk = (current) => items.filter((item) => (item.deps || []).includes(current)).forEach((item) => {
    if (out.has(item.id)) return;
    out.add(item.id);
    walk(item.id);
  });
  walk(id);
  return out;
}
