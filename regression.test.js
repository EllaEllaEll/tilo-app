import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAI, validate} from '../js/validate.js';
import {describe} from '../js/calc.js';
import {esc, todayCard} from '../js/views.js';
import {STORES} from '../js/schema.js';
test('лише питання приймаються, порожня відповідь — ні', () => {
  assert.deepEqual(parseAI('{"items":[],"questions":["Яка вага?"]}').questions, ['Яка вага?']);
  assert.throws(() => parseAI('{"items":[],"questions":[]}'));
  assert.throws(() => parseAI('{"items":[],"questions":[""]}'));
});
const e = v => ({grams: 100, plant: null, per100: {p: v}});
test('неповний підсумок без точного залишку', () => {
  const r = describe([e(10), e(null)], 'p', 85);
  assert.equal(r.value, '≥ 10'); assert.doesNotMatch(r.note, /ще/);
  assert.match(describe([e(90), e(null)], 'p', 85).note, /щонайменше \+5/);
  assert.equal(describe([e(10)], 'p', 85).note, 'ще 75');
  assert.equal(describe([e(null)], 'p', 85).value, '—');
});
const at = '2026-01-02T10:00:00.000Z';
const file = (id, v = 2) => ({app: 'tilo', schemaVersion: v, exportedAt: at, data: {...Object.fromEntries(STORES.map(s => [s, []])),
  products: [{id, updatedAt: at, name: 'тест', brand: '', state: 'asis', source: '', group: 'unknown', plant: null, portion: null, per100: {kcal: null, p: null, f: null, c: null, fib: null}}]}});
test('ID: UUID проходить, небезпечні — ні', () => {
  assert.ok(validate(file('3f2b8c1e-9a4d-4e7b-8c11-0123456789ab')));
  for (const id of ['"><img>', 'a b', '', 'x'.repeat(65)]) assert.throws(() => validate(file(id)));
});
test('екранування атрибутів', () => assert.doesNotMatch(esc(`"'<>`), /["'<>]/));
test('картка «Сьогодні»', () => {
  assert.doesNotMatch(todayCard([{date: '2026-01-02'}], '2026-01-02'), /Записів ще немає/);
  assert.match(todayCard([{date: '2026-01-01'}], '2026-01-02'), /Записів ще немає/);
});
