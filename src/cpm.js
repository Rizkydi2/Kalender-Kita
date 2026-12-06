const DAY = 864e5;
export const date = (s) => new Date(`${s}T00:00:00`);
export const plus = (s, n) => {
  const d = date(s);
  d.setDate(d.getDate() + n);
  return d;
};
export function calculate(items) {
  const map = Object.fromEntries(items.map((x) => [x.id, x]));
  const deps = (a) => (a.deps || []).filter((d) => map[d]);
  const base = Math.min(...items.map((a) => date(a.start).getTime()));
  const memo = {};
  const visiting = new Set();
  function early(id) {
    if (memo[id]) return memo[id];
    const a = map[id];
    if (visiting.has(id)) return { es: 0, ef: a.duration };
    visiting.add(id);
    // Tanggal mulai berlaku sebagai "tidak lebih awal dari": aktivitas tanpa dependensi tetap mulai di tanggalnya.
    const offset = Math.round((date(a.start).getTime() - base) / DAY) || 0;
    const es = Math.max(offset, ...deps(a).map((d) => early(d).ef));
    visiting.delete(id);
    return (memo[id] = { es, ef: es + a.duration });
  }
  items.forEach((a) => early(a.id));
  const project = Math.max(0, ...Object.values(memo).map((x) => x.ef));
  const children = Object.fromEntries(items.map((a) => [a.id, []]));
  items.forEach((a) => deps(a).forEach((d) => children[d].push(a.id)));
  const late = {};
  const seen = new Set();
  function backward(id) {
    if (late[id]) return late[id];
    if (seen.has(id)) return { lf: project, ls: project - map[id].duration };
    seen.add(id);
    const next = children[id];
    const lf = next.length ? Math.min(...next.map((n) => backward(n).ls)) : project;
    seen.delete(id);
    return (late[id] = { lf, ls: lf - map[id].duration });
  }
  [...items].reverse().forEach((a) => backward(a.id));
  return {
    project,
    rows: items.map((a) => ({
      ...a,
      ...memo[a.id],
      ...late[a.id],
      float: Math.max(0, late[a.id].ls - memo[a.id].es),
    })),
  };
}
