import test from 'node:test';
import assert from 'node:assert/strict';
import {validate} from '../js/validate.js';
import {STORES} from '../js/schema.js';
const at = '2026-01-02T10:00:00.000Z';
const good = () => {
  const data = Object.fromEntries(STORES.map(s => [s, []]));
  data.settings = [{id: 'main', theme: 'auto', updatedAt: at}];
  data.targets = [{id: '2026-01-02', kcal: 2000, p: null, updatedAt: at}];
  return {app: 'tilo', schemaVersion: 1, exportedAt: at, data};
};
test('коректна копія проходить', () => assert.ok(validate(good())));
const bad = {
  'порожній data': j => j.data = {},
  'масив замість data': j => j.data = [],
  'немає колекції': j => delete j.data.mood,
  'невідома колекція': j => j.data.extra = [],
  'колекція не масив': j => j.data.targets = {},
  'відʼємні калорії': j => j.data.targets[0].kcal = -1,
  'текст замість числа': j => j.data.targets[0].kcal = '2000',
  'нескінченність': j => j.data.targets[0].kcal = Infinity,
  'понад межу': j => j.data.targets[0].sleep = 25,
  'невідоме поле': j => j.data.targets[0].x = 1,
  'некоректна тема': j => j.data.settings[0].theme = 'neon',
  'неіснуюча дата': j => j.data.targets[0].id = '2026-02-30',
  'некоректний updatedAt': j => j.data.targets[0].updatedAt = 'вчора',
  'повторний ID': j => j.data.targets.push({...j.data.targets[0]}),
  'запис не обʼєкт': j => j.data.targets = [null],
  'чужий застосунок': j => j.app = 'x',
  'новіша версія': j => j.schemaVersion = 99,
  'ще не підтримані записи': j => j.data.diary = [{id: 'a', updatedAt: at}]
};
for (const [name, spoil] of Object.entries(bad)) test('відхиляє: ' + name, () => {
  const j = good(); spoil(j); assert.throws(() => validate(j));
});
