// Чиста перевірка резервної копії: без DOM і IndexedDB.
import {STORES, SCHEMA_VERSION, DATA_MIGRATIONS, LIMITS} from './schema.js';
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
export const isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const isStamp = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v) && isDay(v.slice(0, 10)) && !isNaN(Date.parse(v));
export const inRange = (k, v) => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= LIMITS[k]);
export const isId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(v);
const must = (ok, msg) => { if (!ok) throw new Error(msg); };
const only = (rec, keys, where) => Object.keys(rec).forEach(k => must(keys.includes(k), `${where}: невідоме поле ${k}`));

const FOOD_KEYS = ['id','updatedAt','name','brand','state','source','group','plant','per100'];
export function checkFood(r) {
  must(typeof r.name === 'string' && r.name.trim() && r.name.length <= 200, 'Потрібна назва');
  for (const k of ['brand','source']) must(typeof r[k] === 'string' && r[k].length <= 200, 'Некоректне поле ' + k);
  must(['raw','cooked','asis'].includes(r.state), 'Некоректний стан продукту');
  must(['veg','excluded','mixed','unknown'].includes(r.group), 'Некоректна група');
  const share = v => typeof v === 'number' && v >= 0 && v <= 100;
  must({veg: r.plant === 100, excluded: r.plant === 0, mixed: r.plant === null || share(r.plant), unknown: r.plant === null}[r.group], 'Некоректна частка овочів і фруктів');
  must(isObj(r.per100), 'Немає показників на 100 г');
  only(r.per100, ['kcal','p','f','c','fib'], 'per100');
  for (const k of ['kcal','p','f','c','fib']) { const v = r.per100[k]; must(v === null || (typeof v === 'number' && v >= 0 && v <= (k === 'kcal' ? 900 : 100)), 'Недопустиме значення на 100 г: ' + k); }
  must((r.per100.p ?? 0) + (r.per100.f ?? 0) + (r.per100.c ?? 0) <= 101, 'Б + Ж + В перевищують 100 г');
}
const grams = v => typeof v === 'number' && v > 0 && v <= 5000;

export const RULES = {
  products(r) {
    only(r, [...FOOD_KEYS, 'portion'], 'products');
    must(r.portion === null || grams(r.portion), 'Некоректна порція');
    checkFood(r);
  },
  diary(r) {
    only(r, [...FOOD_KEYS, 'date','meal','time','grams','productId'], 'diary');
    must(isDay(r.date), 'Некоректна дата запису');
    must([0,1,2,3].includes(r.meal), 'Некоректний прийом їжі');
    must(r.time === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(r.time), 'Некоректний час');
    must(grams(r.grams), 'Вага має бути від 0 до 5000 г');
    must(r.productId === null || isId(r.productId), 'Некоректне посилання на продукт');
    checkFood(r);
  },
  settings(r) {
    only(r, ['id', 'updatedAt', 'name', 'theme', 'since', 'lastExport'], 'settings');
    must(r.id === 'main', 'settings: неправильний ID');
    must(['auto', 'light', 'dark'].includes(r.theme), 'Некоректна тема');
    must(r.name === undefined || (typeof r.name === 'string' && r.name.length <= 100), 'Некоректне імʼя');
    for (const k of ['since', 'lastExport']) must(r[k] === undefined || isStamp(r[k]), 'Некоректна дата: ' + k);
  },
  targets(r) {
    only(r, ['id', 'updatedAt', ...Object.keys(LIMITS)], 'targets');
    must(isDay(r.id), 'targets: некоректна дата');
    for (const k of Object.keys(LIMITS)) must(r[k] === undefined || inRange(k, r[k]), 'Недопустиме значення: ' + k);
  }
};

export function validate(j) {
  must(isObj(j) && j.app === 'tilo', 'Це не файл цього застосунку');
  must(Number.isInteger(j.schemaVersion) && j.schemaVersion >= 1, 'Некоректна версія формату');
  must(j.schemaVersion <= SCHEMA_VERSION, 'Файл із новішої версії. Спершу онови застосунок');
  must(isStamp(j.exportedAt), 'Некоректна дата експорту');
  must(isObj(j.data), 'data має бути обʼєктом');
  let data = j.data;
  for (let v = j.schemaVersion; v < SCHEMA_VERSION; v++) data = DATA_MIGRATIONS[v](data);
  for (const name of Object.keys(data)) must(STORES.includes(name), 'Невідомий розділ: ' + name);
  for (const name of STORES) {
    must(Array.isArray(data[name]), 'Відсутній або пошкоджений розділ: ' + name);
    // Розділи без правил ще не мають формату запису, тому мають бути порожні.
    must(RULES[name] || !data[name].length, 'Записи цього розділу ще не підтримуються: ' + name);
    const ids = new Set();
    for (const r of data[name]) {
      must(isObj(r) && isId(r.id), 'Некоректний ID: ' + name);
      must(!ids.has(r.id), 'Повторний ID: ' + name);
      ids.add(r.id);
      must(isStamp(r.updatedAt), 'Некоректна дата зміни: ' + name);
      RULES[name](r);
    }
  }
  return {...j, schemaVersion: SCHEMA_VERSION, data};
}

// Відповідь зовнішнього ШІ: відсутній показник лишається невідомим (null).
export function parseAI(text) {
  const j = JSON.parse(text.replace(/^\s*```(json)?|```\s*$/g, ''));
  must(isObj(j) && Array.isArray(j.items) && j.items.length <= 50, 'Очікується {"items": [...]}');
  const questions = Array.isArray(j.questions) ? j.questions.filter(q => typeof q === 'string' && q.trim()).slice(0, 3) : [];
  must(j.items.length || questions.length, 'У відповіді немає ні позицій, ні питань');
  return {questions, items: j.items.map(x => {
    must(isObj(x) && isObj(x.per100), 'Некоректна позиція');
    const group = x.group ?? 'unknown';
    const item = {name: x.name, brand: x.brand ?? '', state: x.state ?? 'asis', source: 'ШІ: ' + (x.source || 'оцінка'), group,
      plant: {veg: 100, excluded: 0, mixed: x.plant ?? null, unknown: null}[group],
      per100: Object.fromEntries(['kcal','p','f','c','fib'].map(k => [k, x.per100[k] ?? null])), grams: x.grams ?? null};
    checkFood(item);
    must(item.grams === null || grams(item.grams), 'Некоректна вага: ' + item.name);
    return item;
  })};
}
