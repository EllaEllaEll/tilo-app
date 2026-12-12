// Вигадані значення тут лише для тестів і не потрапляють у застосунок.
import test from 'node:test';
import assert from 'node:assert/strict';
import {total, fmt, makeEntry, targetFor, plantShare, num} from '../js/calc.js';
import {validate, parseAI, RULES} from '../js/validate.js';
import {STORES} from '../js/schema.js';
const product = {id: 'p', name: 'тест', brand: '', state: 'asis', source: 'тест', group: 'veg', plant: 100, portion: 50, per100: {kcal: 33.4, p: 1.24, f: 0, c: 7, fib: null}};
const entry = makeEntry(product, {id: 'e', date: '2026-01-02', meal: 0, time: '08:00', grams: 150});
test('перерахунок і підсумки з неокруглених значень', () => {
  assert.equal(fmt(total([entry, entry, entry], 'kcal').sum, 'kcal'), '150');
  assert.equal(fmt(total([{...entry, grams: 300}], 'p').sum, 'p'), '3,7');
});
test('невідоме не є нулем', () => assert.deepEqual(total([entry], 'fib'), {sum: null, missing: 1}));
test('зміна бази не змінює минулий запис', () => { const p = structuredClone(product), e = makeEntry(p, {grams: 100}); p.per100.kcal = 999; assert.equal(e.per100.kcal, 33.4); });
test('редагування ваги перевіряється', () => { assert.doesNotThrow(() => RULES.diary({...entry, grams: 200})); assert.throws(() => RULES.diary({...entry, grams: 0})); });
test('норма за датою, частка, кома', () => { assert.equal(targetFor([{id: '2026-01-03', kcal: 2}, {id: '2026-01-01', kcal: 1}], '2026-01-02').kcal, 1); assert.equal(plantShare('excluded', 50), 0); assert.equal(num('1,5'), 1.5); });
const file = (v, data) => ({app: 'tilo', schemaVersion: v, exportedAt: '2026-01-02T10:00:00.000Z', data: {...Object.fromEntries(STORES.map(s => [s, []])), ...data}});
test('міграція копії v1 зберігає налаштування', () => {
  const s = {id: 'main', theme: 'dark', updatedAt: '2026-01-02T10:00:00.000Z'};
  const out = validate(file(1, {settings: [s]}));
  assert.equal(out.schemaVersion, 2); assert.deepEqual(out.data.settings, [s]);
});
test('імпорт v2 із записами та відхилення пошкоджених', () => {
  const at = {updatedAt: '2026-01-02T10:00:00.000Z'};
  assert.ok(validate(file(2, {diary: [{...entry, ...at}], products: [{...product, ...at}]})));
  assert.throws(() => validate(file(2, {diary: [{...entry, ...at, grams: '5'}]})));
});
test('відповідь ШІ', () => {
  const r = parseAI('```json\n{"items":[{"name":"x","group":"excluded","per100":{"kcal":10}}]}\n```');
  assert.equal(r.items[0].per100.p, null); assert.equal(r.items[0].plant, 0);
  assert.throws(() => parseAI('{"items":[{"name":"x","per100":{"kcal":-1}}]}'));
});
