import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeProjects, toCsv, csvCell } from './data.js';

const item = (o = {}) => ({ id: 'A01', name: 'Satu', start: '2026-11-02', duration: 2, ...o });
const proj = (items) => [{ id: 'p1', name: 'P', client: 'C', items }];

test('data jadwal dinormalisasi dan dependency yang tidak ada dibuang', () => {
  const r = sanitizeProjects(proj([item({ deps: ['A02', 'A01', 'X'] }), item({ id: 'A02' })]));
  assert.deepEqual(r[0].items[0].deps, ['A02']);
  assert.equal(r[0].items[0].duration, 2);
  assert.equal('priority' in r[0].items[0], false);
  assert.equal('progress' in r[0].items[0], false);
});

test('format { projects } diterima, data rusak ditolak', () => {
  assert.equal(sanitizeProjects({ projects: proj([item()]) }).length, 1);
  assert.deepEqual(sanitizeProjects([]), []);
  assert.equal(sanitizeProjects(null), null);
  assert.equal(sanitizeProjects('x'), null);
  assert.equal(sanitizeProjects(proj([item({ start: '2026-02-31' })])), null);
  assert.equal(sanitizeProjects(proj([item({ duration: 0 })])), null);
  assert.equal(sanitizeProjects(proj([item(), item()])), null);
  assert.equal(sanitizeProjects([{ id: 'p', name: '', items: [] }]), null);
});

test('CSV meng-escape kutip, koma, baris baru, dan awalan rumus', () => {
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell('=SUM(A1)'), "'=SUM(A1)");
  assert.equal(csvCell('x\ny'), '"x\ny"');
  assert.equal(csvCell(null), '');
  assert.equal(toCsv([['a', 1], ['b', 2]]), 'a,1\r\nb,2');
});


test('penanda milestone disimpan dan data lama default false', () => {
  const old = sanitizeProjects(proj([item()]));
  assert.equal(old[0].items[0].milestone, false);
  const marked = sanitizeProjects(proj([item({ milestone: true })]));
  assert.equal(marked[0].items[0].milestone, true);
});
