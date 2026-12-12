// Чиста перевірка резервної копії: без DOM і IndexedDB.
import {STORES, SCHEMA_VERSION, DATA_MIGRATIONS, LIMITS} from './schema.js';
const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
export const isDay = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
const isStamp = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(v) && isDay(v.slice(0, 10)) && !isNaN(Date.parse(v));
export const inRange = (k, v) => v === null || (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= LIMITS[k]);
const must = (ok, msg) => { if (!ok) throw new Error(msg); };
const only = (rec, keys, where) => Object.keys(rec).forEach(k => must(keys.includes(k), `${where}: невідоме поле ${k}`));

const RULES = {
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
      must(isObj(r) && typeof r.id === 'string' && r.id, 'Запис без ID: ' + name);
      must(!ids.has(r.id), 'Повторний ID: ' + name);
      ids.add(r.id);
      must(isStamp(r.updatedAt), 'Некоректна дата зміни: ' + name);
      RULES[name](r);
    }
  }
  return {...j, schemaVersion: SCHEMA_VERSION, data};
}
