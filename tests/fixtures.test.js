// Перевірка синтетичних фікстур (WP-0): структура, відсутність персональних даних.
// Тести очікуваної поведінки BUG-002 / BUG-004 / BUG-005 / BUG-006 додаються у відповідних пакетах.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {validate, parseAI} from '../js/validate.js';
const dir = new URL('./fixtures/', import.meta.url);
const read = n => readFileSync(new URL(n, dir), 'utf8');
const names = readdirSync(dir).filter(n => n.endsWith('.json'));
const unparsable = ['corrupted.json'];

test('усі фікстури, крім навмисно пошкодженої, є коректним JSON', () => {
  assert.ok(names.length >= 18);
  for (const n of names) {
    if (unparsable.includes(n)) assert.throws(() => JSON.parse(read(n)), SyntaxError, n);
    else assert.doesNotThrow(() => JSON.parse(read(n)), n);
  }
});

test('синтетична копія v1.2.1 проходить поточну перевірку', () => {
  const j = JSON.parse(read('backup-v1.2.1-synthetic.json'));
  assert.equal(j.schemaVersion, 2);
  const v = validate(j);
  assert.equal(v.data.products.length, 5);
  assert.equal(v.data.diary.length, 4);
  for (const d of v.data.diary) assert.ok(v.data.products.some(p => p.id === d.productId), 'запис щоденника посилається на наявну картку');
});

test('не-файл застосунку відхиляється, пошкоджений JSON не розбирається', () => {
  assert.throws(() => validate(JSON.parse(read('not-tilo.json'))));
});

test('фікстури відповіді ШІ з коректною структурою розбираються', () => {
  const ok = names.filter(n => n.startsWith('ai-') && !['ai-invalid-types.json', 'ai-source-197.json'].includes(n));
  for (const n of ok) assert.ok(parseAI(read(n)).items.length >= 1, n);
  assert.throws(() => parseAI(read('ai-invalid-types.json')));
});

test('межові фікстури source мають довжину 196 і 197 символів', () => {
  assert.equal(JSON.parse(read('ai-source-196.json')).items[0].source.length, 196);
  assert.equal(JSON.parse(read('ai-source-197.json')).items[0].source.length, 197);
});

test('фікстури не містять ознак персональних даних', () => {
  const all = [...readdirSync(dir)].map(read).join('\n').replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, 'UUID');
  assert.doesNotMatch(all, /[\w.+-]+@[\w-]+\.[\w.]+/, 'адреса пошти');
  assert.doesNotMatch(all, /https?:\/\//, 'посилання');
  assert.doesNotMatch(all, /\+?\d{10,}/, 'номер телефону');
});
