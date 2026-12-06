import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from './cpm.js';

const t = (id, start, duration, deps = []) => ({ id, start, duration, deps });
const row = (r, id) => r.rows.find((x) => x.id === id);

test('dependensi menentukan ES/EF, float, dan durasi proyek', () => {
  const r = calculate([t('A', '2026-11-02', 2), t('B', '2026-11-04', 3, ['A']), t('C', '2026-11-04', 1, ['A'])]);
  assert.equal(r.project, 5);
  assert.deepEqual([row(r, 'B').es, row(r, 'B').ef, row(r, 'B').float], [2, 5, 0]);
  assert.equal(row(r, 'C').float, 2);
});

test('tanggal mulai yang jauh setelah induknya menggeser aktivitas', () => {
  const r = calculate([t('A', '2026-11-02', 2), t('D', '2026-11-20', 1)]);
  assert.equal(row(r, 'D').es, 18);
  assert.equal(r.project, 19);
  assert.equal(row(r, 'D').float, 0);
});

test('siklus dan deps hilang tidak membuat hitungan macet atau error', () => {
  const r = calculate([t('A', '2026-11-02', 1, ['B']), { id: 'B', start: '2026-11-02', duration: 1, deps: ['A', 'X'] }, { id: 'C', start: '2026-11-02', duration: 1 }]);
  assert.equal(r.rows.length, 3);
});

test('daftar kosong', () => {
  assert.deepEqual(calculate([]), { project: 0, rows: [] });
});
