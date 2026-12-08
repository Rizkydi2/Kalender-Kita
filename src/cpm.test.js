import test from 'node:test';
import assert from 'node:assert/strict';
import { calculate, descendants, iso, date } from './cpm.js';
const t = (id, start, duration, deps = []) => ({ id, start, duration, deps });
const row = (r, id) => r.rows.find((x) => x.id === id);
test('dependency menentukan tanggal mulai dan selesai aktivitas berikutnya', () => {
  const r = calculate([t('A', '2026-11-02', 2), t('B', '2026-11-02', 3, ['A'])]);
  assert.equal(r.project, 5);
  assert.deepEqual([row(r, 'B').es, row(r, 'B').ef], [2, 5]);
});
test('tanggal mulai yang lebih lambat tetap dihormati', () => {
  const r = calculate([t('A', '2026-11-02', 2), t('B', '2026-11-20', 1)]);
  assert.equal(row(r, 'B').es, 18);
  assert.equal(r.project, 19);
});
test('dependensi yang hilang atau siklus tidak membuat hitungan macet', () => {
  const r = calculate([t('A', '2026-11-02', 1, ['B']), t('B', '2026-11-02', 1, ['A', 'X']), t('C', '2026-11-02', 1)]);
  assert.equal(r.rows.length, 3);
});
test('daftar kosong', () => assert.deepEqual(calculate([]), { project: 0, base: 0, rows: [] }));
test('base adalah tanggal mulai paling awal', () => {
  const r = calculate([t('A', '2026-11-05', 1), t('B', '2026-11-02', 1)]);
  assert.equal(iso(new Date(r.base)), '2026-11-02');
  assert.equal(iso(date('2026-11-02')), '2026-11-02');
});
test('descendants mengumpulkan aktivitas turunan dan aman dari siklus', () => {
  const items = [t('A', '2026-11-02', 1), t('B', '2026-11-02', 1, ['A']), t('C', '2026-11-02', 1, ['B'])];
  assert.deepEqual([...descendants(items, 'A')].sort(), ['B', 'C']);
});
